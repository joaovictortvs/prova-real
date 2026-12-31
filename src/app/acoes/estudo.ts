"use server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, filtrosSalvos } from "@/db";
import { filtrosSchema, limpar, type Filtros } from "@/lib/filtros";
import { exigirUsuario } from "@/server/contas/sessao";
import { contarQuestoes } from "@/server/estudo/questoes";
import { ErroDeEstudo, responder as responderQuestao, type Correcao } from "@/server/estudo/respostas";
import { criarSimulado as criar, excluirSimulado as excluir, finalizarSimulado as finalizar, MAX_QUESTOES, salvarItem as salvar } from "@/server/estudo/simulados";

export type Resultado<T = object> = ({ erro?: undefined } & T) | { erro: string };

async function tentar<T extends object>(f: () => Promise<T>): Promise<Resultado<T>> {
  try { return await f(); } catch (e) {
    if (e instanceof ErroDeEstudo) return { erro: e.message };
    if (e instanceof z.ZodError) return { erro: e.issues[0]?.message ?? "Dados inválidos." };
    throw e;
  }
}
const idQuestao = z.number().int().positive();
const letra = z.string().regex(/^[A-H]$/);
const tempo = z.number().min(0).max(86_400);

export async function responder(questaoId: number, l: string, tempoSeg: number): Promise<Resultado<{ correcao: Correcao }>> {
  const u = await exigirUsuario();
  return tentar(async () => ({ correcao: await responderQuestao({ usuarioId: u.id, questaoId: idQuestao.parse(questaoId), letra: letra.parse(l), tempoSeg: tempo.parse(tempoSeg) }) }));
}

export async function salvarFiltro(nome: string, filtros: Filtros): Promise<Resultado> {
  const u = await exigirUsuario();
  return tentar(async () => {
    const d = { nome: z.string().trim().min(1, "Dê um nome ao filtro.").max(80, "Use no máximo 80 caracteres.").parse(nome), filtros: limpar(filtrosSchema.parse(filtros)) };
    if (!Object.keys(d.filtros).length) throw new ErroDeEstudo("Escolha pelo menos um filtro antes de salvar.");
    const [n] = await db.select({ n: count() }).from(filtrosSalvos).where(eq(filtrosSalvos.usuarioId, u.id));
    if (n!.n >= 50) throw new ErroDeEstudo("Você já tem 50 filtros salvos. Exclua algum para salvar outro.");
    await db.insert(filtrosSalvos).values({ usuarioId: u.id, ...d }).onConflictDoUpdate({ target: [filtrosSalvos.usuarioId, filtrosSalvos.nome], set: { filtros: d.filtros } });
    revalidatePath("/questoes"); revalidatePath("/simulados/novo");
    return {};
  });
}
export async function excluirFiltro(id: number): Promise<void> {
  const u = await exigirUsuario();
  await db.delete(filtrosSalvos).where(and(eq(filtrosSalvos.id, idQuestao.parse(id)), eq(filtrosSalvos.usuarioId, u.id)));
  revalidatePath("/questoes"); revalidatePath("/simulados/novo");
}

export async function contar(filtros: Filtros) {
  const u = await exigirUsuario();
  return contarQuestoes(filtrosSchema.parse(filtros), u.id);
}

const novoSimulado = z.object({
  tipo: z.enum(["personalizado", "aleatorio", "revisao"]), titulo: z.string().trim().min(1, "Dê um título ao simulado.").max(150, "Use um título com até 150 caracteres."),
  filtros: filtrosSchema, quantidade: z.number({ error: "Informe a quantidade de questões." }).int().min(1, "O simulado precisa de pelo menos 1 questão.").max(MAX_QUESTOES, `O limite é de ${MAX_QUESTOES} questões por simulado.`),
  distribuicao: z.enum(["proporcional", "equilibrada", "por_disciplina"]), porDisciplina: z.record(z.string().regex(/^\d+$/), z.number().int().min(0).max(MAX_QUESTOES)).optional(),
  cronometro: z.enum(["nenhum", "progressivo", "regressivo"]), limiteMin: z.number({ error: "Informe o tempo limite em minutos." }).int().min(1, "O tempo limite mínimo é de 1 minuto.").max(600, "O tempo limite máximo é de 600 minutos.").optional(),
}).refine((d) => d.distribuicao !== "por_disciplina" || Object.values(d.porDisciplina ?? {}).reduce((a, b) => a + b, 0) <= MAX_QUESTOES, `O limite é de ${MAX_QUESTOES} questões por simulado.`);

export async function criarSimulado(dados: z.input<typeof novoSimulado>): Promise<Resultado> {
  const u = await exigirUsuario();
  const r = await tentar(async () => criar(u.id, novoSimulado.parse(dados)));
  if (r.erro !== undefined) return r;
  redirect(`/simulados/${r.id}`);
}
const uuid = z.uuid();
export async function salvarItem(simuladoId: string, questaoId: number, d: { letra?: string | null; marcada?: boolean; tempoSeg?: number }): Promise<Resultado> {
  const u = await exigirUsuario();
  return tentar(async () => {
    await salvar(u.id, uuid.parse(simuladoId), idQuestao.parse(questaoId), z.object({ letra: letra.nullable().optional(), marcada: z.boolean().optional(), tempoSeg: tempo.optional() }).parse(d));
    return {};
  });
}
export async function finalizarSimulado(id: string): Promise<Resultado> {
  const u = await exigirUsuario();
  const r = await tentar(async () => { await finalizar(u.id, uuid.parse(id)); return {}; });
  if (r.erro !== undefined) return r;
  redirect(`/simulados/${id}/resultado`);
}
export async function excluirSimulado(id: string): Promise<void> {
  const u = await exigirUsuario();
  await excluir(u.id, uuid.parse(id));
  revalidatePath("/simulados");
}
