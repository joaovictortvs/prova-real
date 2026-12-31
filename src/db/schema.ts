import { sql } from "drizzle-orm";
import {
  boolean, char, check, customType, date, doublePrecision, index, integer, jsonb, pgEnum, pgTable,
  primaryKey, foreignKey, smallint, text, timestamp, unique, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import type { Filtros } from "@/lib/filtros";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const id = () => integer().primaryKey().generatedAlwaysAsIdentity();
const instante = () => timestamp({ withTimezone: true });

export const papel = pgEnum("papel", ["estudante", "admin"]);
export const esfera = pgEnum("esfera", ["federal", "estadual", "municipal"]);
export const categoriaOrgao = pgEnum("categoria_orgao", [
  "policia_civil", "policia_militar", "policia_federal", "policia_rodoviaria_federal", "tribunal",
  "ministerio_publico", "prefeitura", "orgao_estadual", "orgao_federal", "conselho_profissional", "outro",
]);
export const tipoQuestao = pgEnum("tipo_questao", ["multipla_escolha", "certo_errado"]);
export const dificuldade = pgEnum("dificuldade", ["facil", "media", "dificil"]);
/** De onde veio a classificação por disciplina e assunto. */
export const classificacao = pgEnum("classificacao", ["fonte", "automatica", "manual"]);
export const gabaritoStatus = pgEnum("gabarito_status", ["preliminar", "definitivo"]);
export const nivelEscolaridade = pgEnum("nivel_escolaridade", ["fundamental", "medio", "tecnico", "superior"]);
export const origemResposta = pgEnum("origem_resposta", ["avulsa", "simulado", "revisao"]);
export const tipoSimulado = pgEnum("tipo_simulado", ["personalizado", "aleatorio", "revisao"]);
export const cronometro = pgEnum("cronometro", ["nenhum", "progressivo", "regressivo"]);
export const tema = pgEnum("tema", ["sistema", "claro", "escuro"]);

// ---------------------------------------------------------------- catálogo
export const fontes = pgTable("fontes", { id: id(), nome: text().notNull().unique(), url: text(), licenca: text() });

export const bancas = pgTable("bancas", { id: id(), sigla: text().notNull().unique(), nome: text() });

export const estados = pgTable("estados", { uf: char({ length: 2 }).primaryKey(), nome: text().notNull() });

export const municipios = pgTable("municipios", {
  id: id(), nome: text().notNull(), uf: char({ length: 2 }).notNull().references(() => estados.uf),
}, (t) => [unique().on(t.uf, t.nome)]);

export const orgaos = pgTable("orgaos", {
  id: id(), nome: text().notNull(), sigla: text(),
  categoria: categoriaOrgao().notNull(), esfera: esfera().notNull(),
  uf: char({ length: 2 }).references(() => estados.uf),
  municipioId: integer().references(() => municipios.id),
}, (t) => [unique().on(t.nome, t.uf, t.municipioId).nullsNotDistinct(), index().on(t.categoria), index().on(t.uf)]);

export const concursos = pgTable("concursos", {
  id: id(), nome: text().notNull(), ano: smallint().notNull(), editalUrl: text(),
  orgaoId: integer().notNull().references(() => orgaos.id),
  bancaId: integer().notNull().references(() => bancas.id),
}, (t) => [unique().on(t.orgaoId, t.bancaId, t.nome, t.ano), index().on(t.bancaId)]);

export const cargos = pgTable("cargos", { id: id(), nome: text().notNull().unique() });

export const provas = pgTable("provas", {
  id: id(), nome: text().notNull(), ano: smallint().notNull(), dataAplicacao: date(),
  concursoId: integer().notNull().references(() => concursos.id),
  cargoId: integer().references(() => cargos.id),
  fonteId: integer().notNull().references(() => fontes.id),
  nivel: nivelEscolaridade(), gabaritoStatus: gabaritoStatus(),
  urlProva: text(), urlGabarito: text(),
}, (t) => [unique().on(t.concursoId, t.nome), index().on(t.cargoId), index().on(t.ano)]);

export const disciplinas = pgTable("disciplinas", { id: id(), nome: text().notNull().unique() });

/** Dois níveis: assunto (paiId nulo) e subassunto. */
export const assuntos = pgTable("assuntos", {
  id: id(), nome: text().notNull(),
  disciplinaId: integer().notNull().references(() => disciplinas.id),
  paiId: integer(),
}, (t) => [unique().on(t.disciplinaId, t.paiId, t.nome).nullsNotDistinct(), index().on(t.paiId),
  foreignKey({ columns: [t.paiId], foreignColumns: [t.id] })]);

export const questoes = pgTable("questoes", {
  id: id(),
  provaId: integer().notNull().references(() => provas.id),
  numero: smallint().notNull(),
  tipo: tipoQuestao().notNull(),
  textoApoio: text(),
  enunciado: text().notNull(),
  /** Letra da alternativa, ou C/E em certo ou errado. Nulo quando anulada. */
  gabarito: char({ length: 1 }),
  anulada: boolean().notNull().default(false),
  desatualizada: boolean().notNull().default(false),
  /** Fora do ar por pedido de titular ou decisão do administrador. O histórico de respostas é mantido. */
  retirada: boolean().notNull().default(false),
  alerta: text(),
  disciplinaId: integer().notNull().references(() => disciplinas.id),
  assuntoId: integer().notNull().references(() => assuntos.id),
  subassuntoId: integer().references(() => assuntos.id),
  classificacao: classificacao().notNull().default("fonte"),
  dificuldade: dificuldade(),
  comentario: text(),
  comentarioFonte: text(),
  totalRespostas: integer().notNull().default(0),
  totalAcertos: integer().notNull().default(0),
  criadaEm: instante().notNull().defaultNow(),
  atualizadaEm: instante().notNull().defaultNow(),
  busca: tsvector().generatedAlwaysAs(sql`to_tsvector('pt_busca', coalesce(texto_apoio, '') || ' ' || enunciado)`),
}, (t) => [
  unique().on(t.provaId, t.numero),
  index().on(t.disciplinaId, t.assuntoId), index().on(t.assuntoId), index().on(t.subassuntoId),
  index("questoes_busca_idx").using("gin", t.busca),
  check("gabarito_ou_anulada", sql`${t.anulada} or ${t.gabarito} is not null`),
]);

export const alternativas = pgTable("alternativas", {
  questaoId: integer().notNull().references(() => questoes.id, { onDelete: "cascade" }),
  letra: char({ length: 1 }).notNull(), texto: text().notNull(),
}, (t) => [primaryKey({ columns: [t.questaoId, t.letra] })]);

// ---------------------------------------------------------------- usuários
export const usuarios = pgTable("usuarios", {
  id: uuid().primaryKey().defaultRandom(),
  nome: text().notNull(), email: text().notNull(), senhaHash: text().notNull(),
  papel: papel().notNull().default("estudante"),
  criadoEm: instante().notNull().defaultNow(),
}, (t) => [uniqueIndex("usuarios_email_idx").on(sql`lower(${t.email})`)]);

const usuarioId = () => uuid().notNull().references(() => usuarios.id, { onDelete: "cascade" });

/** Guarda só o hash do token; o valor fica no cookie do navegador. */
export const sessoes = pgTable("sessoes", {
  tokenHash: text().primaryKey(), usuarioId: usuarioId(),
  criadaEm: instante().notNull().defaultNow(), expiraEm: instante().notNull(),
}, (t) => [index().on(t.usuarioId)]);

export const recuperacoes = pgTable("recuperacoes", {
  tokenHash: text().primaryKey(), usuarioId: usuarioId(), expiraEm: instante().notNull(),
}, (t) => [index().on(t.usuarioId)]);

export const tentativasAcesso = pgTable("tentativas_acesso", {
  id: id(), chave: text().notNull(), em: instante().notNull().defaultNow(),
}, (t) => [index().on(t.chave, t.em)]);

export const preferencias = pgTable("preferencias", {
  usuarioId: usuarioId().primaryKey(),
  tema: tema().notNull().default("sistema"),
  concursoAlvo: text(),
  metaDiaria: smallint().notNull().default(20),
  questoesPorPagina: smallint().notNull().default(10),
  questoesPorSimulado: smallint().notNull().default(20),
  cronometro: cronometro().notNull().default("progressivo"),
  ocultarDesatualizadas: boolean().notNull().default(true),
});

export const filtrosSalvos = pgTable("filtros_salvos", {
  id: id(), usuarioId: usuarioId(), nome: text().notNull(), filtros: jsonb().$type<Filtros>().notNull(),
  criadoEm: instante().notNull().defaultNow(),
}, (t) => [unique().on(t.usuarioId, t.nome)]);

// ---------------------------------------------------------------- estudo
export type ConfigSimulado = { filtros: Filtros; distribuicao: "proporcional" | "equilibrada" | "por_disciplina" | "prioridade"; porDisciplina?: Record<string, number> };

export const simulados = pgTable("simulados", {
  id: uuid().primaryKey().defaultRandom(), usuarioId: usuarioId(),
  tipo: tipoSimulado().notNull(), titulo: text().notNull(),
  config: jsonb().$type<ConfigSimulado>().notNull(),
  cronometro: cronometro().notNull().default("nenhum"), limiteSeg: integer(),
  iniciadoEm: instante().notNull().defaultNow(), finalizadoEm: instante(),
}, (t) => [index().on(t.usuarioId, t.iniciadoEm)]);

export const simuladoQuestoes = pgTable("simulado_questoes", {
  simuladoId: uuid().notNull().references(() => simulados.id, { onDelete: "cascade" }),
  questaoId: integer().notNull().references(() => questoes.id),
  ordem: smallint().notNull(), letra: char({ length: 1 }), marcada: boolean().notNull().default(false),
  tempoSeg: integer().notNull().default(0),
}, (t) => [primaryKey({ columns: [t.simuladoId, t.questaoId] }), unique().on(t.simuladoId, t.ordem)]);

export const respostas = pgTable("respostas", {
  id: id(), usuarioId: usuarioId(),
  questaoId: integer().notNull().references(() => questoes.id),
  letra: char({ length: 1 }).notNull(),
  /** Nulo quando a questão foi anulada: não conta como acerto nem como erro. */
  correta: boolean(),
  tempoSeg: integer().notNull().default(0),
  origem: origemResposta().notNull().default("avulsa"),
  simuladoId: uuid().references(() => simulados.id, { onDelete: "set null" }),
  em: instante().notNull().defaultNow(),
}, (t) => [index().on(t.usuarioId, t.em), index().on(t.usuarioId, t.questaoId), index().on(t.questaoId)]);

/**
 * Meu Banco de Revisão: uma linha por conteúdo em que o usuário já errou.
 * assuntoId aponta para o nível mais específico (subassunto, se houver).
 */
export const revisoes = pgTable("revisoes", {
  usuarioId: usuarioId(),
  assuntoId: integer().notNull().references(() => assuntos.id),
  dominio: doublePrecision().notNull(),
  facilidade: doublePrecision().notNull(),
  intervaloDias: integer().notNull(),
  proximaEm: instante().notNull(),
  ultimoErroEm: instante().notNull(),
  adicionadoEm: instante().notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.usuarioId, t.assuntoId] }), index().on(t.usuarioId, t.proximaEm)]);

export const pedidosRemocao = pgTable("pedidos_remocao", {
  id: id(), nome: text().notNull(), email: text().notNull(), questoes: text().notNull(), motivo: text().notNull(),
  em: instante().notNull().defaultNow(), resolvidoEm: instante(),
});

export const importacoes = pgTable("importacoes", {
  id: id(), usuarioId: uuid().references(() => usuarios.id, { onDelete: "set null" }),
  arquivo: text().notNull(), criadas: integer().notNull(), atualizadas: integer().notNull(), inalteradas: integer().notNull(),
  erros: jsonb().$type<{ local: string; mensagem: string }[]>().notNull(), em: instante().notNull().defaultNow(),
});
