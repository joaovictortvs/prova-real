/**
 * Transforma o texto de um caderno de prova em questões de múltipla escolha.
 * Trabalha sobre texto já em ordem de leitura (uma coluna após a outra).
 */
export type QuestaoExtraida = { numero: number; tipo: "multipla_escolha"; enunciado: string; alternativas: Record<string, string>; gabarito: string | null; anulada: boolean };

const INICIO = /^\s*(?:quest[ãa]o\s+(\d{1,3})\s*[.:–-]?|(\d{1,3})\s*[.)–-]?)\s*$/i;
const INICIO_NOMEADO = /^\s*quest[ãa]o\s+(\d{1,3})\b/im;
const ALTERNATIVA = /^\s*\(?([A-Ea-e])\s*\)\s*(.*)$/;

const juntar = (linhas: string[]) => linhas.join("\n").split(/\n\s*\n/).map((p) => p.split("\n").map((l) => l.trim()).filter(Boolean).join(" ").replace(/\s{2,}/g, " ")).filter(Boolean).join("\n\n");

export function extrairQuestoes(texto: string): { questoes: Omit<QuestaoExtraida, "gabarito" | "anulada">[]; problemas: string[] } {
  // Com títulos "Questão N", números soltos (páginas, por exemplo) são ignorados.
  const nomeado = INICIO_NOMEADO.test(texto);
  const blocos: { numero: number; linhas: string[] }[] = [];
  for (const linha of texto.split(/\r?\n|\f/)) {
    const m = linha.match(INICIO);
    const n = m ? Number(m[1] ?? (nomeado ? NaN : m[2])) : NaN;
    const anterior = blocos.at(-1)?.numero ?? 0;
    // Com título, aceita saltos (o que faltar é relatado); sem título, exige sequência.
    if (nomeado ? n > anterior && n <= anterior + 10 : n === anterior + 1) blocos.push({ numero: n, linhas: [] });
    else blocos.at(-1)?.linhas.push(linha);
  }
  const problemas: string[] = [];
  const questoes = blocos.flatMap(({ numero, linhas }) => {
    const enunciado: string[] = [];
    const alts: { letra: string; linhas: string[] }[] = [];
    for (const l of linhas) {
      const m = l.match(ALTERNATIVA);
      const esperada = String.fromCharCode(65 + alts.length);
      if (m && m[1]!.toUpperCase() === esperada) alts.push({ letra: esperada, linhas: [m[2]!] });
      else (alts.at(-1)?.linhas ?? enunciado).push(l);
    }
    const alternativas = Object.fromEntries(alts.map((a) => [a.letra, juntar(a.linhas).replace(/\n\n/g, " ")]));
    const e = juntar(enunciado);
    if (!e || alts.length < 4 || Object.values(alternativas).some((t) => !t)) { problemas.push(`Questão ${numero}: enunciado ou alternativas incompletos (${alts.length} alternativas lidas). Pode ter imagem ou diagramação diferente.`); return []; }
    return [{ numero, tipo: "multipla_escolha" as const, enunciado: e, alternativas }];
  });
  for (let i = 1; i <= (blocos.at(-1)?.numero ?? 0); i++) if (!blocos.some((b) => b.numero === i)) problemas.push(`Questão ${i}: não encontrada.`);
  return { questoes, problemas };
}

/**
 * Lê gabaritos em linhas alternadas (números, depois letras) ou em pares "1 A", "01-B".
 * tipo escolhe o caderno quando o arquivo traz vários ("TIPO 1", "TIPO 2"…).
 */
export function lerGabarito(texto: string, tipo?: number): Map<number, string> {
  let t = texto;
  if (tipo) {
    const partes = texto.split(/(?=\bTIPO\s+0?\d\b)/i);
    t = partes.find((p) => new RegExp(`^TIPO\\s+0?${tipo}\\b`, "i").test(p)) ?? texto;
  }
  const mapa = new Map<number, string>();
  const linhas = t.split("\n").map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < linhas.length - 1; i++) {
    const nums = linhas[i]!.split(/\s+/), letras = linhas[i + 1]!.split(/\s+/);
    if (nums.length < 5 || nums.length !== letras.length || !nums.every((n) => /^\d{1,3}$/.test(n)) || !letras.every((l) => /^(?:[A-E]\*?|\*|X|ANULADA)$/i.test(l))) continue;
    nums.forEach((n, k) => { if (!mapa.has(+n)) mapa.set(+n, /[*X]|ANULADA/i.test(letras[k]!) ? "*" : letras[k]!.toUpperCase()); });
  }
  if (!mapa.size) for (const m of t.matchAll(/\b(\d{1,3})\s*[-–.:)]?\s+?([A-E]|ANULADA|X|\*)(?=[\s;,.]|$)/g)) if (!mapa.has(+m[1]!)) mapa.set(+m[1]!, /[*X]|ANULADA/.test(m[2]!) ? "*" : m[2]!);
  return mapa;
}
