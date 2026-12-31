import { sql } from "drizzle-orm";
import { db, type Conexao } from "@/db";
import { distribuir, nivel, prioridade, type Nivel } from "@/lib/revisao";

export type ItemRevisao = {
  assuntoId: number; assunto: string; subassunto: string | null; disciplinaId: number; disciplina: string;
  erros: number; acertos: number; dominio: number; nivel: Nivel; prioridade: number; disponiveis: number;
  ultimoErroEm: Date; proximaEm: Date; intervaloDias: number; vencida: boolean;
};

/** Assuntos do banco de revisão do usuário, do mais ao menos prioritário. */
export async function bancoDeRevisao(usuarioId: string, agora = new Date(), con: Conexao = db): Promise<ItemRevisao[]> {
  type Linha = Omit<ItemRevisao, "nivel" | "prioridade" | "vencida" | "ultimoErroEm" | "proximaEm"> & { facilidade: number; ultimoErroEm: string; proximaEm: string };
  const { rows } = await con.execute<Linha>(sql`
    select v.assunto_id as "assuntoId", coalesce(pai.nome, a.nome) as assunto, case when pai.id is null then null else a.nome end as subassunto,
      d.id as "disciplinaId", d.nome as disciplina, v.dominio, v.facilidade, v.intervalo_dias as "intervaloDias", v.ultimo_erro_em as "ultimoErroEm", v.proxima_em as "proximaEm",
      coalesce(h.erros, 0)::int as erros, coalesce(h.acertos, 0)::int as acertos,
      (select count(*)::int from questoes q where coalesce(q.subassunto_id, q.assunto_id) = v.assunto_id and not q.retirada and not q.anulada and not q.desatualizada) as disponiveis
    from revisoes v join assuntos a on a.id = v.assunto_id left join assuntos pai on pai.id = a.pai_id join disciplinas d on d.id = a.disciplina_id
    left join (select coalesce(q.subassunto_id, q.assunto_id) as aid, count(*) filter (where r.correta) as acertos, count(*) filter (where not r.correta) as erros
      from respostas r join questoes q on q.id = r.questao_id where r.usuario_id = ${usuarioId} group by 1) h on h.aid = v.assunto_id
    where v.usuario_id = ${usuarioId}`);
  return rows.map(({ facilidade, ...l }) => {
    const e = { dominio: l.dominio, facilidade, intervaloDias: l.intervaloDias, ultimoErroEm: new Date(l.ultimoErroEm), proximaEm: new Date(l.proximaEm) };
    return { ...l, ...e, nivel: nivel(l.dominio), prioridade: prioridade(e, agora), vencida: e.proximaEm <= agora };
  }).sort((a, b) => b.prioridade - a.prioridade || a.assuntoId - b.assuntoId);
}

/**
 * Escolhe questões para o simulado de revisão. A prioridade define quantas vêm de
 * cada assunto; dentro dele, primeiro as nunca resolvidas, depois as que o usuário
 * errou por último e, por fim, as respondidas há mais tempo.
 */
export async function selecionarRevisao(con: Conexao, usuarioId: string, quantidade: number, disciplinaIds?: number[], agora = new Date()): Promise<number[]> {
  const itens = (await bancoDeRevisao(usuarioId, agora, con)).filter((i) => !disciplinaIds?.length || disciplinaIds.includes(i.disciplinaId));
  const cotas = distribuir(itens.map((i) => ({ id: i.assuntoId, prioridade: i.prioridade, disponiveis: i.disponiveis })), quantidade);
  if (!cotas.size) return [];
  const valores = sql.join([...cotas].map(([id, n]) => sql`(${id}::int, ${n}::int)`), sql`, `);
  const { rows } = await con.execute<{ id: number }>(sql`
    select id from (
      select q.id, c.n, row_number() over (partition by c.assunto order by (u.correta is null) desc, u.correta asc, u.em asc, random()) as pos
      from (values ${valores}) as c(assunto, n)
      join questoes q on coalesce(q.subassunto_id, q.assunto_id) = c.assunto and not q.retirada and not q.anulada and not q.desatualizada
      left join lateral (select r.correta, r.em from respostas r where r.usuario_id = ${usuarioId} and r.questao_id = q.id order by r.em desc, r.id desc limit 1) u on true
    ) x where pos <= n order by random()`);
  return rows.map((r) => r.id);
}
