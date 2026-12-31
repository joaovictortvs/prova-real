import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { DIA, pesoDeEstudo } from "@/lib/revisao";
import { diaIso, FUSO } from "@/lib/formato";
import { SEM_ASSUNTO } from "@/lib/rotulos";
import { DE } from "./questoes";

export type Grupo = { id: number; nome: string; detalhe: string | null; total: number; acertos: number };
export type Periodo = "dia" | "semana" | "mes";
export type Ponto = { inicio: string; acertos: number; erros: number; tempoSeg: number };

export async function resumo(usuarioId: string, agora = new Date()) {
  const { rows: [t] } = await db.execute<{ total: number; acertos: number; erros: number; tempo: number; hoje: number }>(sql`
    select count(*)::int as total, count(*) filter (where correta)::int as acertos, count(*) filter (where not correta)::int as erros, coalesce(sum(tempo_seg), 0)::int as tempo,
      count(*) filter (where (em at time zone ${FUSO})::date = ${diaIso(agora)}::date)::int as hoje
    from respostas where usuario_id = ${usuarioId}`);
  const { rows: dias } = await db.execute<{ dia: string }>(sql`select distinct (em at time zone ${FUSO})::date::text as dia from respostas where usuario_id = ${usuarioId} order by dia desc limit 400`);
  // Sequência de dias estudados; hoje ainda sem estudo não quebra a sequência.
  const estudados = new Set(dias.map((d) => d.dia));
  let sequencia = 0;
  let d = Date.parse(diaIso(agora));
  if (!estudados.has(diaIso(agora))) d -= DIA;
  while (estudados.has(new Date(d).toISOString().slice(0, 10))) { sequencia++; d -= DIA; }
  return { ...t!, sequencia };
}

/** Série contínua: períodos sem estudo aparecem com zero. */
export async function evolucao(usuarioId: string, periodo: Periodo, agora = new Date()): Promise<Ponto[]> {
  const [unidade, passo, n] = { dia: ["day", "1 day", 29], semana: ["week", "1 week", 15], mes: ["month", "1 month", 11] }[periodo] as [string, string, number];
  const hoje = diaIso(agora);
  const { rows } = await db.execute<Ponto>(sql`
    with s as (select generate_series(date_trunc(${unidade}, ${hoje}::timestamp) - ${n}::int * ${passo}::interval, date_trunc(${unidade}, ${hoje}::timestamp), ${passo}::interval) as i)
    select to_char(s.i, 'YYYY-MM-DD') as inicio, count(r.id) filter (where r.correta)::int as acertos, count(r.id) filter (where not r.correta)::int as erros, coalesce(sum(r.tempo_seg), 0)::int as "tempoSeg"
    from s left join respostas r on r.usuario_id = ${usuarioId} and date_trunc(${unidade}, r.em at time zone ${FUSO}) = s.i group by s.i order by s.i`);
  return rows;
}

const GRUPOS = {
  disciplina: [sql`d.id`, sql`d.nome`, sql`null`],
  assunto: [sql`coalesce(sa.id, a.id)`, sql`coalesce(a.nome || ' › ' || sa.nome, a.nome)`, sql`d.nome`],
  banca: [sql`b.id`, sql`b.sigla`, sql`null`],
  concurso: [sql`c.id`, sql`c.nome`, sql`b.sigla`],
} satisfies Record<string, [SQL, SQL, SQL]>;
export type Dimensao = keyof typeof GRUPOS;

export async function desempenhoPor(usuarioId: string, dim: Dimensao): Promise<Grupo[]> {
  const [id, nome, detalhe] = GRUPOS[dim];
  const { rows } = await db.execute<Grupo>(sql`select ${id} as id, ${nome} as nome, ${detalhe} as detalhe, count(*)::int as total, count(*) filter (where r.correta)::int as acertos
    from respostas r join ${DE} on q.id = r.questao_id where r.usuario_id = ${usuarioId} and r.correta is not null group by 1, 2, 3 order by total desc, nome`);
  return rows;
}

/** Respostas mínimas para afirmar algo sobre um assunto. */
export const MINIMO_ANALISE = 3;
export const MINIMO_DOMINIO = 5;

export type Analise = {
  fracos: (Grupo & { peso: number; incidencia: number })[];
  dominados: Grupo[];
  insuficiente: boolean;
};

export async function analisar(usuarioId: string): Promise<Analise> {
  const [grupos, { rows: inc }] = await Promise.all([
    desempenhoPor(usuarioId, "assunto"),
    db.execute<{ id: number; n: number }>(sql`select coalesce(subassunto_id, assunto_id) as id, count(*)::int as n from questoes where not anulada and not retirada group by 1`),
  ]);
  const incidencia = new Map(inc.map((i) => [i.id, i.n]));
  const maior = Math.max(1, ...incidencia.values());
  // "Assunto não classificado" não é um conteúdo que se possa estudar.
  const definidos = grupos.filter((g) => g.nome !== SEM_ASSUNTO);
  const avaliaveis = definidos.filter((g) => g.total >= MINIMO_ANALISE);
  const fracos = avaliaveis.filter((g) => g.acertos / g.total < 0.7)
    .map((g) => { const n = incidencia.get(g.id) ?? 0; return { ...g, incidencia: n, peso: pesoDeEstudo(g.acertos, g.total, n / maior) }; })
    .sort((a, b) => b.peso - a.peso).slice(0, 5);
  const dominados = definidos.filter((g) => g.total >= MINIMO_DOMINIO && g.acertos / g.total >= 0.8).sort((a, b) => b.acertos / b.total - a.acertos / a.total || b.total - a.total);
  return { fracos, dominados, insuficiente: avaliaveis.length === 0 };
}

export type LinhaHistorico = { id: number; questaoId: number; letra: string; correta: boolean | null; em: string; tempoSeg: number; origem: string; disciplina: string; assunto: string; banca: string; prova: string; trecho: string };
export async function historico(usuarioId: string, f: { resultado?: "acertos" | "erros"; disciplina?: number }, pagina: number, porPagina = 25) {
  const onde = sql`r.usuario_id = ${usuarioId} ${f.resultado === "acertos" ? sql`and r.correta` : f.resultado === "erros" ? sql`and not r.correta` : sql``} ${f.disciplina ? sql`and q.disciplina_id = ${f.disciplina}` : sql``}`;
  const [{ rows: [t] }, { rows }] = await Promise.all([
    db.execute<{ n: number }>(sql`select count(*)::int as n from respostas r join questoes q on q.id = r.questao_id where ${onde}`),
    db.execute<LinhaHistorico>(sql`select r.id, r.questao_id as "questaoId", r.letra, r.correta, r.em, r.tempo_seg as "tempoSeg", r.origem, d.nome as disciplina, a.nome as assunto, b.sigla as banca, p.nome as prova, case when q.retirada then 'Questão retirada do ar' else left(q.enunciado, 160) end as trecho
      from respostas r join ${DE} on q.id = r.questao_id where ${onde} order by r.em desc, r.id desc limit ${porPagina} offset ${(pagina - 1) * porPagina}`),
  ]);
  return { total: t!.n, linhas: rows };
}
