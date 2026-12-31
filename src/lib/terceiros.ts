/**
 * Heurística para questões que reproduzem texto de outra autoria (notícia, poema,
 * trecho de livro). Prefere excluir a mais: são as de maior risco em site público.
 */
const ATRIBUICAO = /dispon[ií]vel em|\badaptad[oa]\b|https?:\/\/|www\.|\bfonte:|extra[ií]d[oa] d|\bIn: |\bEditora\b|(?:Rio de Janeiro|S[ãa]o Paulo): /i;
const DE_TEXTO = new Set(["Português", "Língua Inglesa"]);

export function temTextoDeTerceiros(q: { disciplina: string; textoApoio: string | null; enunciado: string }): boolean {
  if (q.textoApoio && (DE_TEXTO.has(q.disciplina) || ATRIBUICAO.test(q.textoApoio))) return true;
  if (DE_TEXTO.has(q.disciplina) && q.enunciado.length > 700) return true;
  // Em TI, endereços e "fonte:" costumam ser parte do problema, não citação.
  return !["Tecnologia da Informação", "Informática"].includes(q.disciplina) && ATRIBUICAO.test(q.enunciado);
}
