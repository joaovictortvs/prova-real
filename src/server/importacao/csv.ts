import { parse } from "csv-parse/sync";

/** Colunas do CSV, na ordem do arquivo de exemplo. */
export const COLUNAS = [
  "fonte_nome", "fonte_url", "fonte_licenca", "concurso", "ano", "banca", "orgao", "orgao_sigla", "orgao_categoria", "esfera", "uf", "municipio",
  "edital_url", "prova", "cargo", "data_aplicacao", "nivel", "gabarito_status", "prova_url", "gabarito_url",
  "numero", "tipo", "texto_apoio", "enunciado", "a", "b", "c", "d", "e", "gabarito", "anulada", "desatualizada", "alerta",
  "disciplina", "assunto", "subassunto", "dificuldade", "comentario", "comentario_fonte",
] as const;
const OBRIGATORIAS = ["fonte_nome", "concurso", "ano", "banca", "orgao", "orgao_categoria", "esfera", "prova", "numero", "tipo", "enunciado", "disciplina"];

const sim = (v?: string) => /^(sim|s|1|true|verdadeiro)$/i.test(v?.trim() ?? "");

/** Converte o CSV (vírgula ou ponto e vírgula) em lotes, agrupando as linhas por prova. */
export function csvParaLotes(conteudo: string): unknown[] {
  const primeira = conteudo.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  const linhas = parse(conteudo, {
    bom: true, columns: (c: string[]) => c.map((x) => x.trim().toLowerCase()), skip_empty_lines: true, relax_column_count_less: true,
    delimiter: primeira.split(";").length > primeira.split(",").length ? ";" : ",",
  }) as Record<string, string>[];
  if (!linhas.length) throw new Error("O arquivo não tem nenhuma linha de dados.");
  const faltam = OBRIGATORIAS.filter((c) => !(c in linhas[0]!));
  if (faltam.length) throw new Error(`Faltam colunas no arquivo: ${faltam.join(", ")}.`);

  const lotes = new Map<string, { questoes: unknown[] } & Record<string, unknown>>();
  for (const l of linhas) {
    const v = (c: (typeof COLUNAS)[number]) => l[c]?.trim() || null;
    const chave = JSON.stringify([v("fonte_nome"), v("banca"), v("orgao"), v("uf"), v("municipio"), v("concurso"), v("ano"), v("prova")]);
    if (!lotes.has(chave)) lotes.set(chave, {
      fonte: { nome: v("fonte_nome"), url: v("fonte_url"), licenca: v("fonte_licenca") },
      concurso: { nome: v("concurso"), ano: v("ano"), banca: v("banca"), editalUrl: v("edital_url"), orgao: { nome: v("orgao"), sigla: v("orgao_sigla"), categoria: v("orgao_categoria"), esfera: v("esfera"), uf: v("uf"), municipio: v("municipio") } },
      prova: { nome: v("prova"), cargo: v("cargo"), dataAplicacao: v("data_aplicacao"), nivel: v("nivel"), gabaritoStatus: v("gabarito_status"), urlProva: v("prova_url"), urlGabarito: v("gabarito_url") },
      questoes: [],
    });
    const alternativas = Object.fromEntries((["a", "b", "c", "d", "e"] as const).flatMap((c) => (v(c) ? [[c.toUpperCase(), v(c)]] : [])));
    lotes.get(chave)!.questoes.push({
      numero: v("numero"), tipo: v("tipo"), textoApoio: v("texto_apoio"), enunciado: v("enunciado"), alternativas, gabarito: v("gabarito"),
      anulada: sim(l.anulada), desatualizada: sim(l.desatualizada), alerta: v("alerta"),
      disciplina: v("disciplina"), assunto: v("assunto"), subassunto: v("subassunto"), dificuldade: v("dificuldade"),
      comentario: v("comentario"), comentarioFonte: v("comentario_fonte"),
    });
  }
  return [...lotes.values()];
}
