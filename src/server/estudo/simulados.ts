import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db, respostas, simuladoQuestoes, simulados, type ConfigSimulado, type Tx } from "@/db";
import type { Filtros } from "@/lib/filtros";
import { condicoes, DE } from "./questoes";
import { ErroDeEstudo, registrarResposta } from "./respostas";
import { selecionarRevisao } from "./revisao";

export type NovoSimulado = {
  tipo: "personalizado" | "aleatorio" | "revisao"; titulo: string; filtros: Filtros; quantidade: number;
  distribuicao: ConfigSimulado["distribuicao"]; porDisciplina?: Record<string, number>;
  cronometro: "nenhum" | "progressivo" | "regressivo"; limiteMin?: number;
};
export const MAX_QUESTOES = 200;
/** Tolerância para respostas que saíram do navegador no último instante. */
const FOLGA_MS = 10_000;

async function selecionar(tx: Tx, usuarioId: string, n: NovoSimulado): Promise<number[]> {
  if (n.tipo === "revisao") return selecionarRevisao(tx, usuarioId, n.quantidade, n.filtros.disciplina);
  const onde = sql`${condicoes(n.filtros, usuarioId)} and not q.anulada`;
  if (n.distribuicao === "por_disciplina") {
    const pedidos = Object.entries(n.porDisciplina ?? {}).filter(([, q]) => q > 0);
    if (!pedidos.length) throw new ErroDeEstudo("Informe quantas questões quer de pelo menos uma disciplina.");
    const valores = sql.join(pedidos.map(([id, q]) => sql`(${Number(id)}::int, ${q}::int)`), sql`, `);
    const { rows } = await tx.execute<{ id: number }>(sql`select x.id from (select q.id, d.nome, cota.n, row_number() over (partition by q.disciplina_id order by random()) as pos
      from ${DE} join (values ${valores}) as cota(did, n) on cota.did = q.disciplina_id where ${onde}) x where pos <= x.n order by x.nome, pos`);
    return rows.map((r) => r.id);
  }
  // Equilibrada: uma de cada disciplina por rodada, até completar a quantidade.
  const { rows } = await tx.execute<{ id: number }>(n.distribuicao === "equilibrada"
    ? sql`select id from (select q.id, row_number() over (partition by q.disciplina_id order by random()) as pos from ${DE} where ${onde}) x order by pos, random() limit ${n.quantidade}`
    : sql`select q.id from ${DE} where ${onde} order by random() limit ${n.quantidade}`);
  return rows.map((r) => r.id);
}

export async function criarSimulado(usuarioId: string, n: NovoSimulado): Promise<{ id: string; total: number }> {
  return db.transaction(async (tx) => {
    const ids = await selecionar(tx, usuarioId, n);
    if (!ids.length) throw new ErroDeEstudo(n.tipo === "revisao"
      ? "Não há questões para revisar. Seu banco de revisão é preenchido quando você erra uma questão."
      : "Nenhuma questão do banco atende a esses filtros. Remova algum deles e tente de novo.");
    const [s] = await tx.insert(simulados).values({
      usuarioId, tipo: n.tipo, titulo: n.titulo, config: { filtros: n.filtros, distribuicao: n.tipo === "revisao" ? "prioridade" : n.distribuicao, ...(n.porDisciplina ? { porDisciplina: n.porDisciplina } : {}) },
      cronometro: n.cronometro, limiteSeg: n.cronometro === "regressivo" ? (n.limiteMin ?? ids.length * 3) * 60 : null,
    }).returning({ id: simulados.id });
    await tx.insert(simuladoQuestoes).values(ids.map((questaoId, i) => ({ simuladoId: s!.id, questaoId, ordem: i + 1 })));
    return { id: s!.id, total: ids.length };
  });
}

/** Sempre filtra pelo dono: o id de outra pessoa se comporta como inexistente. */
export async function obterSimulado(usuarioId: string, id: string) {
  const [s] = await db.select().from(simulados).where(and(eq(simulados.id, id), eq(simulados.usuarioId, usuarioId)));
  if (!s) return null;
  const itens = await db.select().from(simuladoQuestoes).where(eq(simuladoQuestoes.simuladoId, id)).orderBy(asc(simuladoQuestoes.ordem));
  return { ...s, itens };
}
export type Simulado = NonNullable<Awaited<ReturnType<typeof obterSimulado>>>;

const prazo = (s: { iniciadoEm: Date; limiteSeg: number | null }) => (s.limiteSeg ? +s.iniciadoEm + s.limiteSeg * 1000 : Infinity);
export const expirou = (s: { iniciadoEm: Date; limiteSeg: number | null; finalizadoEm: Date | null }, agora = Date.now()) => !s.finalizadoEm && agora > prazo(s) + FOLGA_MS;

export async function salvarItem(usuarioId: string, simuladoId: string, questaoId: number, d: { letra?: string | null; marcada?: boolean; tempoSeg?: number }) {
  await db.transaction(async (tx) => {
    const [s] = await tx.select().from(simulados).where(and(eq(simulados.id, simuladoId), eq(simulados.usuarioId, usuarioId))).for("share");
    if (!s) throw new ErroDeEstudo("Simulado não encontrado.");
    if (s.finalizadoEm) throw new ErroDeEstudo("Este simulado já foi finalizado.");
    if (expirou(s)) throw new ErroDeEstudo("O tempo do simulado terminou.");
    const campos = {
      ...(d.letra !== undefined ? { letra: d.letra } : {}), ...(d.marcada !== undefined ? { marcada: d.marcada } : {}),
      ...(d.tempoSeg ? { tempoSeg: sql`least(${simuladoQuestoes.tempoSeg} + ${Math.max(0, Math.round(d.tempoSeg))}, 1800)` } : {}),
    };
    if (Object.keys(campos).length) await tx.update(simuladoQuestoes).set(campos).where(and(eq(simuladoQuestoes.simuladoId, simuladoId), eq(simuladoQuestoes.questaoId, questaoId)));
  });
}

/** Corrige tudo de uma vez. Chamar de novo não duplica respostas. */
export async function finalizarSimulado(usuarioId: string, id: string) {
  await db.transaction(async (tx) => {
    const agora = new Date();
    const [s] = await tx.select().from(simulados).where(and(eq(simulados.id, id), eq(simulados.usuarioId, usuarioId))).for("update");
    if (!s) throw new ErroDeEstudo("Simulado não encontrado.");
    if (s.finalizadoEm) return;
    const itens = await tx.select().from(simuladoQuestoes).where(eq(simuladoQuestoes.simuladoId, id)).orderBy(asc(simuladoQuestoes.ordem));
    for (const i of itens) if (i.letra) {
      await registrarResposta(tx, { usuarioId, questaoId: i.questaoId, letra: i.letra, tempoSeg: i.tempoSeg, origem: s.tipo === "revisao" ? "revisao" : "simulado", simuladoId: id, agora });
    }
    await tx.update(simulados).set({ finalizadoEm: new Date(Math.min(+agora, prazo(s))) }).where(eq(simulados.id, id));
  });
}

export async function excluirSimulado(usuarioId: string, id: string) {
  await db.delete(simulados).where(and(eq(simulados.id, id), eq(simulados.usuarioId, usuarioId)));
}

export async function listarSimulados(usuarioId: string, limite = 50) {
  return db.select({
    id: simulados.id, tipo: simulados.tipo, titulo: simulados.titulo, iniciadoEm: simulados.iniciadoEm, finalizadoEm: simulados.finalizadoEm,
    total: sql<number>`(select count(*)::int from simulado_questoes i where i.simulado_id = simulados.id)`,
    respondidas: sql<number>`(select count(*)::int from simulado_questoes i where i.simulado_id = simulados.id and i.letra is not null)`,
    acertos: sql<number>`(select count(*)::int from ${respostas} r where r.simulado_id = simulados.id and r.correta)`,
  }).from(simulados).where(eq(simulados.usuarioId, usuarioId)).orderBy(desc(simulados.iniciadoEm)).limit(limite);
}

export const emAndamento = (usuarioId: string) =>
  db.select({ id: simulados.id, titulo: simulados.titulo }).from(simulados).where(and(eq(simulados.usuarioId, usuarioId), isNull(simulados.finalizadoEm))).orderBy(desc(simulados.iniciadoEm)).limit(1);
