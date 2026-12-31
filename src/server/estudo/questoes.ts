import { sql, type SQL } from "drizzle-orm";
import { db, type Conexao } from "@/db";
import type { Filtros } from "@/lib/filtros";

/** Toda consulta de questões passa por estas junções; os apelidos valem nas condições. */
export const DE = sql`questoes q
  join provas p on p.id = q.prova_id
  join concursos c on c.id = p.concurso_id
  join orgaos o on o.id = c.orgao_id
  join bancas b on b.id = c.banca_id
  join disciplinas d on d.id = q.disciplina_id
  join assuntos a on a.id = q.assunto_id
  left join assuntos sa on sa.id = q.subassunto_id
  left join cargos g on g.id = p.cargo_id`;

const em = (coluna: SQL, v?: readonly (string | number)[]) => (v?.length ? sql`${coluna} in (${sql.join(v.map((x) => sql`${x}`), sql`, `)})` : undefined);

/** Dificuldade informada pela fonte ou, na falta dela, medida nas respostas (mínimo de 20). */
export const DIFICULDADE = sql`coalesce(q.dificuldade::text, case when q.total_respostas < 20 then null
  when q.total_acertos >= 0.7 * q.total_respostas then 'facil' when q.total_acertos >= 0.4 * q.total_respostas then 'media' else 'dificil' end)`;

export function condicoes(f: Filtros, usuarioId: string): SQL {
  const ultima = sql`(select r.correta from respostas r where r.usuario_id = ${usuarioId} and r.questao_id = q.id order by r.em desc, r.id desc limit 1)`;
  const respondida = sql`exists (select 1 from respostas r where r.usuario_id = ${usuarioId} and r.questao_id = q.id)`;
  const codigo = f.q?.match(/^q(\d{1,9})$/i)?.[1];
  const partes: (SQL | undefined)[] = [
    f.q ? (codigo ? sql`q.id = ${Number(codigo)}` : sql`q.busca @@ websearch_to_tsquery('pt_busca', ${f.q})`) : undefined,
    em(sql`c.banca_id`, f.banca), em(sql`o.categoria::text`, f.categoria), em(sql`c.orgao_id`, f.orgao), em(sql`o.uf`, f.uf),
    em(sql`o.municipio_id`, f.municipio), em(sql`p.concurso_id`, f.concurso), em(sql`q.prova_id`, f.prova), em(sql`p.cargo_id`, f.cargo),
    f.anoDe ? sql`p.ano >= ${f.anoDe}` : undefined, f.anoAte ? sql`p.ano <= ${f.anoAte}` : undefined,
    em(sql`q.disciplina_id`, f.disciplina),
    f.assunto?.length ? sql`(${em(sql`q.assunto_id`, f.assunto)} or ${em(sql`q.subassunto_id`, f.assunto)})` : undefined,
    em(sql`q.tipo::text`, f.tipo), em(DIFICULDADE, f.dificuldade),
    f.comComentario ? sql`q.comentario is not null` : undefined,
    f.desatualizadas === "nao" ? sql`not q.desatualizada` : undefined,
    f.situacao === "nao_resolvidas" ? sql`not ${respondida}` : f.situacao === "resolvidas" ? respondida
      : f.situacao === "acertei" ? sql`${ultima}` : f.situacao === "errei" ? sql`not ${ultima}` : undefined,
  ];
  return sql.join([sql`not q.retirada`, ...partes.filter((p) => p !== undefined)], sql` and `);
}

export type Alternativa = { letra: string; texto: string };
export type Questao = {
  id: number; numero: number; tipo: "multipla_escolha" | "certo_errado"; textoApoio: string | null; enunciado: string; alternativas: Alternativa[];
  retirada: boolean; anulada: boolean; desatualizada: boolean; alerta: string | null; classificacao: "fonte" | "automatica" | "manual"; dificuldade: string | null;
  disciplinaId: number; disciplina: string; assuntoId: number; assunto: string; subassuntoId: number | null; subassunto: string | null;
  banca: string; orgao: string; uf: string | null; concurso: string; prova: string; provaId: number; cargo: string | null; ano: number;
  urlProva: string | null; urlGabarito: string | null; gabaritoStatus: string | null;
  /** Última resposta deste usuário, se houver. */
  ultima: { correta: boolean | null; em: string } | null;
};
export type Gabarito = { gabarito: string | null; comentario: string | null; comentarioFonte: string | null };

const RETIRADA = "Esta questão foi retirada do ar. Sua resposta continua contando nas estatísticas.";

/** Colunas públicas: gabarito e comentário ficam de fora de propósito. */
const COLUNAS = (usuarioId: string) => sql`q.id, q.numero, q.tipo, q.retirada,
  case when not q.retirada then q.texto_apoio end as "textoApoio", case when q.retirada then ${RETIRADA} else q.enunciado end as enunciado, q.anulada, q.desatualizada, q.alerta, q.classificacao,
  ${DIFICULDADE} as dificuldade, q.disciplina_id as "disciplinaId", d.nome as disciplina, q.assunto_id as "assuntoId", a.nome as assunto,
  q.subassunto_id as "subassuntoId", sa.nome as subassunto, b.sigla as banca, coalesce(o.sigla, o.nome) as orgao, o.uf, c.nome as concurso,
  p.nome as prova, p.id as "provaId", g.nome as cargo, p.ano, p.url_prova as "urlProva", p.url_gabarito as "urlGabarito", p.gabarito_status as "gabaritoStatus",
  coalesce((select json_agg(json_build_object('letra', x.letra, 'texto', x.texto) order by x.letra) from alternativas x where x.questao_id = q.id and not q.retirada), '[]') as alternativas,
  (select json_build_object('correta', r.correta, 'em', r.em) from respostas r where r.usuario_id = ${usuarioId} and r.questao_id = q.id order by r.em desc, r.id desc limit 1) as ultima`;

export async function listarQuestoes(f: Filtros, usuarioId: string, pagina: number, porPagina: number) {
  const onde = condicoes(f, usuarioId);
  const [total, linhas] = await Promise.all([
    db.execute<{ n: number }>(sql`select count(*)::int as n from ${DE} where ${onde}`),
    db.execute<Questao>(sql`select ${COLUNAS(usuarioId)} from ${DE} where ${onde} order by p.ano desc, p.data_aplicacao desc nulls last, p.id desc, q.numero limit ${porPagina} offset ${(pagina - 1) * porPagina}`),
  ]);
  return { total: total.rows[0]!.n, questoes: linhas.rows };
}

export async function questoesPorId(ids: number[], usuarioId: string): Promise<Questao[]> {
  if (!ids.length) return [];
  const { rows } = await db.execute<Questao>(sql`select ${COLUNAS(usuarioId)} from ${DE} where ${em(sql`q.id`, ids)}`);
  const m = new Map(rows.map((q) => [q.id, q]));
  return ids.flatMap((i) => m.get(i) ?? []);
}

export async function gabaritos(ids: number[], con: Conexao = db): Promise<Map<number, Gabarito>> {
  if (!ids.length) return new Map();
  const { rows } = await con.execute<Gabarito & { id: number }>(sql`select q.id, q.gabarito, case when not q.retirada then q.comentario end as comentario, q.comentario_fonte as "comentarioFonte" from questoes q where ${em(sql`q.id`, ids)}`);
  return new Map(rows.map(({ id, ...g }) => [id, g]));
}

export async function contarQuestoes(f: Filtros, usuarioId: string): Promise<{ total: number; disciplinas: { id: number; nome: string; n: number }[] }> {
  const { rows } = await db.execute<{ id: number; nome: string; n: number }>(sql`select d.id, d.nome, count(*)::int as n from ${DE} where ${condicoes(f, usuarioId)} and not q.anulada group by d.id order by n desc, d.nome`);
  return { total: rows.reduce((s, r) => s + r.n, 0), disciplinas: rows };
}

export type Opcao = { valor: string; rotulo: string; n: number; pai?: string };
export type Opcoes = Record<"banca" | "categoria" | "orgao" | "uf" | "municipio" | "concurso" | "prova" | "cargo" | "disciplina" | "assunto", Opcao[]> & { anos: [number, number] };

/** Opções dos filtros com a quantidade de questões de cada uma no banco. */
export async function opcoesDeFiltro(): Promise<Opcoes> {
  const q = async (consulta: SQL) => (await db.execute<Opcao>(consulta)).rows;
  const contagem = (chave: SQL) => sql`(select ${chave} as k, count(*)::int as n from questoes q join provas p on p.id = q.prova_id join concursos c on c.id = p.concurso_id join orgaos o on o.id = c.orgao_id where not q.retirada group by 1)`;
  const [banca, categoria, orgao, uf, municipio, concurso, prova, cargo, disciplina, assunto, anos] = await Promise.all([
    q(sql`select b.id::text as valor, b.sigla as rotulo, coalesce(k.n, 0) as n from bancas b left join ${contagem(sql`c.banca_id`)} k on k.k = b.id order by n desc, b.sigla`),
    q(sql`select k.k::text as valor, k.k::text as rotulo, k.n from ${contagem(sql`o.categoria`)} k`),
    q(sql`select o.id::text as valor, o.nome || case when o.uf is not null and o.nome not like '%' || o.uf || '%' then ' (' || o.uf || ')' else '' end as rotulo, k.n, o.categoria::text as pai from orgaos o join ${contagem(sql`o.id`)} k on k.k = o.id order by rotulo`),
    q(sql`select e.uf as valor, e.nome as rotulo, coalesce(k.n, 0) as n from estados e left join ${contagem(sql`o.uf`)} k on k.k = e.uf order by e.nome`),
    q(sql`select m.id::text as valor, m.nome || '/' || m.uf as rotulo, k.n, m.uf as pai from municipios m join ${contagem(sql`o.municipio_id`)} k on k.k = m.id order by m.nome`),
    q(sql`select c.id::text as valor, c.nome || case when c.nome like '%' || c.ano || '%' then '' else ' (' || c.ano || ')' end as rotulo, k.n, c.orgao_id::text as pai from concursos c join ${contagem(sql`c.id`)} k on k.k = c.id order by c.ano desc, c.id desc`),
    q(sql`select p.id::text as valor, p.nome as rotulo, k.n, p.concurso_id::text as pai from provas p join ${contagem(sql`p.id`)} k on k.k = p.id order by p.ano desc, p.id desc`),
    q(sql`select g.id::text as valor, g.nome as rotulo, k.n from cargos g join ${contagem(sql`p.cargo_id`)} k on k.k = g.id order by g.nome`),
    q(sql`select d.id::text as valor, d.nome as rotulo, coalesce(k.n, 0) as n from disciplinas d left join ${contagem(sql`q.disciplina_id`)} k on k.k = d.id order by d.nome`),
    q(sql`select a.id::text as valor, case when a.pai_id is null then a.nome else pai.nome || ' › ' || a.nome end as rotulo, k.n, a.disciplina_id::text as pai from assuntos a left join assuntos pai on pai.id = a.pai_id
      join (select x.id as k, count(*)::int as n from questoes q join assuntos x on x.id in (q.assunto_id, q.subassunto_id) where not q.retirada group by 1) k on k.k = a.id order by rotulo`),
    db.execute<{ de: number; ate: number }>(sql`select coalesce(min(ano), 2010)::int as de, coalesce(max(ano), 2010)::int as ate from provas`),
  ]);
  return { banca, categoria, orgao, uf, municipio, concurso, prova, cargo, disciplina, assunto, anos: [anos.rows[0]!.de, anos.rows[0]!.ate] };
}

let cache: { em: number; opcoes: Promise<Opcoes> } | null = null;
/** As opções só mudam com importações; um minuto de cache poupa a consulta mais cara. */
export function opcoesEmCache(): Promise<Opcoes> {
  if (!cache || Date.now() - cache.em > 60_000) {
    const opcoes = opcoesDeFiltro();
    cache = { em: Date.now(), opcoes };
    opcoes.catch(() => { cache = null; });
  }
  return cache.opcoes;
}
export const limparCacheDeOpcoes = () => { cache = null; };
