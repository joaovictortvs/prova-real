import { z } from "zod";
import { categoriaOrgao, dificuldade, esfera, gabaritoStatus, nivelEscolaridade, tipoQuestao } from "@/db/schema";

const texto = (max: number) => z.string().trim().min(1, "não pode ficar vazio").max(max, `tem mais de ${max} caracteres`);
const opcional = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null);
const link = z.url({ protocol: /^https?$/, error: "precisa ser um endereço http(s)" }).nullish().or(z.literal("").transform(() => null));

export const loteSchema = z.object({
  /** Origem rastreável é obrigatória: a plataforma só exibe questões de provas reais. */
  fonte: z.object({ nome: texto(200), url: link, licenca: opcional(200) }),
  concurso: z.object({
    nome: texto(300), ano: z.coerce.number().int().min(1980).max(new Date().getFullYear() + 1), banca: texto(80), editalUrl: link,
    orgao: z.object({
      nome: texto(300), sigla: opcional(30), categoria: z.enum(categoriaOrgao.enumValues), esfera: z.enum(esfera.enumValues),
      uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "precisa ser a sigla do estado").nullish().or(z.literal("").transform(() => null)),
      municipio: opcional(150),
    }).refine((o) => !o.municipio || o.uf, { path: ["uf"], message: "é obrigatória quando há município" }),
  }),
  prova: z.object({
    nome: texto(300), cargo: opcional(300), ano: z.coerce.number().int().min(1980).max(2100).nullish(),
    dataAplicacao: z.iso.date("precisa estar no formato AAAA-MM-DD").nullish().or(z.literal("").transform(() => null)),
    nivel: z.enum(nivelEscolaridade.enumValues).nullish(), gabaritoStatus: z.enum(gabaritoStatus.enumValues).nullish(),
    urlProva: link, urlGabarito: link,
  }),
  // As questões são validadas uma a uma para que um erro não descarte a prova inteira.
  questoes: z.array(z.unknown()).min(1, "o lote não tem questões").max(1000),
});
export type Lote = z.infer<typeof loteSchema>;

export const questaoSchema = z.object({
  numero: z.coerce.number().int().min(1).max(1000),
  tipo: z.enum(tipoQuestao.enumValues),
  textoApoio: opcional(30_000),
  enunciado: texto(30_000),
  alternativas: z.record(z.string(), z.string()).nullish().transform((a) =>
    Object.fromEntries(Object.entries(a ?? {}).map(([l, t]) => [l.trim().toUpperCase(), t.trim()] as const).filter(([, t]) => t).sort(([x], [y]) => x.localeCompare(y)))),
  gabarito: z.string().trim().toUpperCase().nullish().transform((g) => (!g ? null : g === "CERTO" ? "C" : g === "ERRADO" ? "E" : g)),
  anulada: z.boolean().default(false), desatualizada: z.boolean().default(false),
  alerta: opcional(1000),
  disciplina: texto(150), assunto: opcional(200), subassunto: opcional(200),
  classificacao: z.enum(["fonte", "automatica", "manual"]).default("fonte"),
  dificuldade: z.enum(dificuldade.enumValues).nullish().transform((v) => v ?? null),
  comentario: opcional(30_000), comentarioFonte: opcional(300),
}).superRefine((q, ctx) => {
  const erro = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  const letras = Object.keys(q.alternativas);
  if (q.tipo === "multipla_escolha") {
    if (letras.length < 2) erro("alternativas", "precisa de pelo menos duas alternativas");
    if (letras.join("") !== "ABCDEFGH".slice(0, letras.length)) erro("alternativas", "as letras precisam ser A, B, C… sem pular nenhuma");
    if (q.gabarito && !letras.includes(q.gabarito)) erro("gabarito", `"${q.gabarito}" não está entre as alternativas`);
  } else {
    if (letras.length) erro("alternativas", "questões de certo ou errado não têm alternativas");
    if (q.gabarito && !["C", "E"].includes(q.gabarito)) erro("gabarito", "precisa ser C (certo) ou E (errado)");
  }
  if (!q.gabarito && !q.anulada) erro("gabarito", "é obrigatório, a não ser que a questão esteja anulada");
  if (q.subassunto && !q.assunto) erro("assunto", "é obrigatório quando há subassunto");
});
export type QuestaoImportada = z.infer<typeof questaoSchema>;

export const mensagens = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".") || "lote"}: ${i.message}`).join("; ");
