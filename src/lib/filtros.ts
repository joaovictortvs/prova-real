import { z } from "zod";
import { CATEGORIAS, DIFICULDADES, SITUACOES, TIPOS } from "./rotulos";

const chaves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const ids = z.array(z.coerce.number().int().positive()).max(200);
const ano = z.coerce.number().int().min(1980).max(2100);

/** Valores inválidos vindos da URL são ignorados, em vez de derrubar a página. */
const lista = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);

export const filtrosSchema = z.object({
  q: z.string().trim().max(200).optional().catch(undefined),
  banca: lista(ids),
  categoria: lista(z.array(z.enum(chaves(CATEGORIAS)))),
  orgao: lista(ids),
  uf: lista(z.array(z.string().regex(/^[A-Z]{2}$/)).max(27)),
  municipio: lista(ids),
  concurso: lista(ids),
  prova: lista(ids),
  cargo: lista(ids),
  anoDe: ano.optional().catch(undefined),
  anoAte: ano.optional().catch(undefined),
  disciplina: lista(ids),
  assunto: lista(ids),
  tipo: lista(z.array(z.enum(chaves(TIPOS)))),
  dificuldade: lista(z.array(z.enum(chaves(DIFICULDADES)))),
  situacao: z.enum(chaves(SITUACOES)).optional().catch(undefined),
  comComentario: z.coerce.boolean().optional().catch(undefined),
  /** "sim" inclui questões marcadas como desatualizadas; sem valor, vale a preferência. */
  desatualizadas: z.enum(["sim", "nao"]).optional().catch(undefined),
});
export type Filtros = z.infer<typeof filtrosSchema>;

const LISTAS = ["banca", "categoria", "orgao", "uf", "municipio", "concurso", "prova", "cargo", "disciplina", "assunto", "tipo", "dificuldade"] as const;
export type CampoLista = (typeof LISTAS)[number];

/** Remove campos vazios para que filtros iguais gerem o mesmo JSON e a mesma URL. */
export function limpar(f: Filtros): Filtros {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0) && v !== "todas")) as Filtros;
}

export function lerUrl(params: Record<string, string | string[] | undefined>): Filtros {
  const bruto: Record<string, unknown> = {};
  for (const chave of Object.keys(filtrosSchema.shape)) {
    const v = params[chave];
    if (v === undefined || v === "") continue;
    bruto[chave] = (LISTAS as readonly string[]).includes(chave) ? [v].flat().filter(Boolean) : [v].flat()[0];
  }
  return limpar(filtrosSchema.parse(bruto));
}

export function paraUrl(f: Filtros, extra: Record<string, string | number | undefined> = {}): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(limpar(f))) for (const x of [v].flat()) p.append(k, String(x));
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const contarFiltros = (f: Filtros) =>
  Object.entries(limpar(f)).reduce((n, [, v]) => n + (Array.isArray(v) ? v.length : 1), 0);
