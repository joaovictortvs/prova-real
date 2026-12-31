/**
 * Converte o corpus legal-nlp/oab-exams (licença MIT) para o formato de importação.
 * Uso: npm run preparar:oab -- <pasta do corpus clonado>
 *
 * 1. lê os textos anotados; 2. confere cada gabarito com o PDF oficial;
 * 3. completa a disciplina ausente; 4. infere assunto; 5. grava data/oab/*.json.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AREAS, SEM_ASSUNTO, classificarAssunto } from "./taxonomia";
import { treinar, type Item } from "./disciplinas";

const raiz = process.argv[2];
if (!raiz || !existsSync(join(raiz, "official/raw"))) {
  console.error("Informe a pasta do corpus: git clone https://github.com/legal-nlp/oab-exams.git");
  process.exit(1);
}
const COMMIT = "b47d6f318c98fc213c1dc5d0ee7de8d2b98cfbd3";
const URL_CORPUS = `https://github.com/legal-nlp/oab-exams`;

// [arquivo raw, pdf, nome do exame, data de aplicação da 1ª fase]
const EXAMES: [string, string, string, string][] = [
  ["2010-01", "2010-1", "Exame de Ordem Unificado 2010.1", "2010-06-13"],
  ["2010-02", "2010-2", "Exame de Ordem Unificado 2010.2", "2010-09-26"],
  ["2011-03", "2011-3", "Exame de Ordem Unificado 2010.3", "2011-02-13"],
  ["2011-04", "2011-4", "IV Exame de Ordem Unificado", "2011-07-17"],
  ["2011-05", "2011-5", "V Exame de Ordem Unificado", "2011-10-30"],
  ["2012-06", "2012-6", "VI Exame de Ordem Unificado", "2012-02-05"],
  ["2012-06a", "2012-6|-reapplication", "VI Exame de Ordem Unificado (reaplicação)", "2012-02-26"],
  ["2012-07", "2012-7", "VII Exame de Ordem Unificado", "2012-05-27"],
  ["2012-08", "2012-8", "VIII Exame de Ordem Unificado", "2012-09-09"],
  ["2012-09", "2012-9", "IX Exame de Ordem Unificado", "2012-12-16"],
  ["2013-10", "2013-10", "X Exame de Ordem Unificado", "2013-04-28"],
  ["2013-11", "2013-11", "XI Exame de Ordem Unificado", "2013-08-18"],
  ["2013-12", "2013-12", "XII Exame de Ordem Unificado", "2013-12-15"],
  ["2014-13", "2014-13", "XIII Exame de Ordem Unificado", "2014-04-13"],
  ["2014-14", "2014-14", "XIV Exame de Ordem Unificado", "2014-08-03"],
  ["2014-15", "2014-15", "XV Exame de Ordem Unificado", "2014-11-16"],
  ["2015-16", "2015-16", "XVI Exame de Ordem Unificado", "2015-03-15"],
  ["2015-17", "2015-17", "XVII Exame de Ordem Unificado", "2015-07-19"],
  ["2015-18", "2015-18", "XVIII Exame de Ordem Unificado", "2015-11-29"],
  ["2016-19", "2016-19", "XIX Exame de Ordem Unificado", "2016-04-03"],
  ["2016-20", "2016-20", "XX Exame de Ordem Unificado", "2016-07-24"],
  ["2016-20a", "2016-20|-reapplication", "XX Exame de Ordem Unificado (reaplicação)", "2016-08-14"],
  ["2016-21", "2016-21", "XXI Exame de Ordem Unificado", "2016-11-27"],
  ["2017-22", "2017-22", "XXII Exame de Ordem Unificado", "2017-04-02"],
  ["2017-23", "2017-23", "XXIII Exame de Ordem Unificado", "2017-07-23"],
  ["2017-24", "2017-24", "XXIV Exame de Ordem Unificado", "2017-11-19"],
  ["2018-25", "2018-25", "XXV Exame de Ordem Unificado", "2018-04-08"],
];

const caminhoPdf = (id: string, folha: boolean) => {
  const [base, sufixo = ""] = id.split("|");
  return `official/pdf/${base}${folha ? "-as" : ""}${sufixo}.pdf`;
};

/** Junta linhas quebradas do texto bruto, preservando parágrafos e itens. */
function paragrafos(t: string) {
  return t.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.split("\n").map((l) => l.trim()).filter(Boolean)
    .reduce((s, l) => (s === "" ? l : /^(?:[IVX]+\s*[-–—.)]|[ivx]+\s*[.)])\s*/.test(l) && /[.:;,?]$|\be$/.test(s) ? `${s}\n${l}` : `${s} ${l}`), "")
    .replace(/[ \t]{2,}/g, " ")).filter(Boolean).join("\n\n");
}

type Bruta = { numero: number; nula: boolean; areas: string[]; enunciado: string; alternativas: Record<string, string>; correta: string | null };

function lerProva(arquivo: string): Bruta[] {
  const texto = readFileSync(arquivo, "utf8");
  return texto.split(/^Quest[ãa]o +(?=\d+)/m).slice(1).map((bloco) => {
    const [cab = "", ...resto] = bloco.split("\n");
    const numero = parseInt(cab, 10);
    const corpo = resto.join("\n");
    const areas = (corpo.match(/^AREA(.*)$/m)?.[1] ?? "").replace("PHILOSHOPY", "PHILOSOPHY").trim().split(/\s+/).filter(Boolean);
    const [antes = "", depois = ""] = corpo.replace(/^AREA.*$/m, "").split(/^OPTIONS\s*$/m);
    const alternativas: Record<string, string> = {};
    let correta: string | null = null;
    for (const m of depois.matchAll(/^\s*([A-E])(:CORRECT)?\)\s*([\s\S]*?)(?=^\s*[A-E](?::CORRECT)?\)|(?![\s\S]))/gm)) {
      alternativas[m[1]!] = paragrafos(m[3]!).replace(/\n\n/g, " ");
      if (m[2]) correta = m[1]!;
    }
    return { numero, nula: /NULL/.test(cab), areas, enunciado: paragrafos(antes), alternativas, correta };
  });
}

/** Gabarito do caderno tipo 1 extraído do PDF oficial. "*" indica anulada. */
function lerFolha(pdf: string, total: number) {
  const saida = (args: string[]) => execFileSync("pdftotext", [...args, pdf, "-"], { stdio: ["ignore", "pipe", "ignore"] }).toString();
  const layout = saida(["-layout"]);
  const mapa = new Map<number, string>();
  const linhas = layout.split("\n");
  for (let i = 0; i < linhas.length && mapa.size < total; i++) {
    if (/TIPO 2/.test(linhas[i]!) && mapa.size) break; // o corpus transcreve só o caderno tipo 1
    const nums = linhas[i]!.trim().split(/\s+/);
    if (nums.length < 10 || !nums.every((n) => /^\d+$/.test(n))) continue;
    const seguinte = linhas.slice(i + 1).find((l) => l.trim());
    const letras = seguinte?.trim().split(/\s+/) ?? [];
    if (letras.length === nums.length && letras.every((l) => /^(?:[A-E]\*?|\*|X)$/.test(l))) nums.forEach((n, k) => { if (!mapa.has(+n)) mapa.set(+n, letras[k]!); });
    else if (/[A-E]/.test(seguinte ?? "")) throw new Error(`${pdf}: linha de respostas ilegível: ${seguinte}`);
  }
  // XII Exame: tabela "tipo 1 | tipo 2 | tipo 3 | tipo 4 | gabarito".
  if (mapa.size < total && /TABELA DE CORRESPOND/.test(layout)) { mapa.clear(); for (const m of layout.matchAll(/(\d+)\s+\d+\s+\d+\s+\d+\s+([A-E*])(?=\s|$)/g)) mapa.set(+m[1]!, m[2]!); }
  if (mapa.size === 0) for (const m of layout.matchAll(/\b(\d{3})\s*[–-]\s*([A-E])\b/g)) if (!mapa.has(+m[1]!)) mapa.set(+m[1]!, m[2]!);
  if (mapa.size === 0) {
    const t = saida([]).split(/\s+/);
    for (let i = 0; i < t.length - 1; i++) if (/^\d{1,3}$/.test(t[i]!) && /^[A-E]$/.test(t[i + 1]!) && +t[i]! === mapa.size + 1) mapa.set(+t[i]!, t[i + 1]!);
  }
  return { mapa, definitivo: /DEFINITIVO/i.test(layout) };
}

// --- fundamento legal anotado pelos autores do corpus -----------------------
const NORMAS: [RegExp, string][] = [
  [/lei:1994-07-04;8906/, "Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB)"],
  [/regulamento\.geral:1994/, "Regulamento Geral do Estatuto da Advocacia e da OAB"],
  [/codigo\.etica\.disciplina\.oab:1995|codigo\.etica/, "Código de Ética e Disciplina da OAB de 1995"],
  [/constituicao:1988|constituicao\.federal:1988/, "Constituição Federal de 1988"],
  [/ato\.disposicoes\.constitucionais/, "Ato das Disposições Constitucionais Transitórias"],
];
const romano = (n: number) => [["X", 10], ["IX", 9], ["V", 5], ["IV", 4], ["I", 1]].reduce((s, [r, v]) => { while (n >= (v as number)) { s += r; n -= v as number; } return s; }, "");
const romanoAlto = (n: number) => "L".repeat(Math.floor(n / 50)) + (n % 50 >= 40 ? "XL" + romano((n % 50) - 40) : romano(n % 50));

function dispositivo(frag: string) {
  const partes: string[] = [];
  for (const p of frag.split("_")) {
    let m;
    if ((m = p.match(/^art(\d+)(?:-(\d+))?$/))) partes.push(`art. ${m[1]}${m[2] ? `-${String.fromCharCode(64 + +m[2])}` : ""}`);
    else if (p === "cpt") partes.push("caput");
    else if (/^par1u$/.test(p)) partes.push("parágrafo único");
    else if ((m = p.match(/^par(\d+)$/))) partes.push(`§ ${m[1]}º`);
    else if ((m = p.match(/^inc(\d+)$/))) partes.push(`inciso ${romanoAlto(+m[1]!)}`);
    else if ((m = p.match(/^ali(\d+)$/))) partes.push(`alínea "${String.fromCharCode(96 + +m[1]!)}"`);
    else return null;
  }
  return partes.join(", ");
}
function fundamento(urn: string) {
  const [base = "", frag = ""] = urn.replace(/\s/g, "").replace("art_", "art").split("!");
  let norma = NORMAS.find(([r]) => r.test(base))?.[1];
  const lei = base.match(/federal:lei(?:\.complementar)?:(\d{4})-[\d-]+;(\d+)/);
  if (!norma && lei) norma = `Lei nº ${Number(lei[2]).toLocaleString("pt-BR")}/${lei[1]}`;
  const d = dispositivo(frag);
  return norma && d ? `${norma}, ${d}` : null;
}
function lerJustificativas() {
  const mapa = new Map<string, string[]>();
  for (const f of ["ethics.yaml", "const.yaml"]) {
    // Leitura linha a linha: o arquivo repete a chave "urn", o que YAML estrito rejeita.
    let chave = "", exame = "";
    for (const l of readFileSync(join(raiz!, "justifications", f), "utf8").split("\n")) {
      const m = l.match(/^(?:- | {2})(exam|question|urn):\s*(.*)$/);
      if (m?.[1] === "exam") exame = m[2]!.trim();
      else if (m?.[1] === "question") chave = `${exame}/${m[2]!.trim()}`;
      else if (m?.[1] === "urn") {
        const t = fundamento(m[2]!);
        if (t) mapa.set(chave, [...new Set([...(mapa.get(chave) ?? []), t])]);
      }
    }
  }
  return mapa;
}

function alerta(area: string, data: string): string | null {
  if (area === "CIVIL-PROCEDURE" && data < "2016-03-18") return "Prova anterior à vigência do Código de Processo Civil de 2015. A resposta pode ter mudado.";
  if ((area === "LABOUR" || area === "LABOUR-PROCEDURE") && data < "2018-01-01") return "Questão elaborada antes de a Reforma Trabalhista (Lei nº 13.467/2017) ser cobrada. A resposta pode ter mudado.";
  if (area === "ETHICS" && data < "2016-09-01") return "Prova anterior à vigência do atual Código de Ética e Disciplina da OAB (2016). Confira se a regra continua valendo.";
  if (area === "INTERNATIONAL" && data < "2017-11-21") return "Prova anterior à Lei de Migração (Lei nº 13.445/2017). Confira se a regra continua valendo.";
  return null;
}

// --- processamento ----------------------------------------------------------
const provas = EXAMES.map(([raw]) => lerProva(join(raiz!, "official/raw", `${raw}.txt`)));
const textoDe = (q: Bruta) => `${q.enunciado} ${Object.values(q.alternativas).join(" ")}`;
const itens: Item[][] = provas.map((p) => p.map((q) => ({ texto: textoDe(q), area: q.areas[0] && AREAS[q.areas[0]] ? q.areas[0] : null })));

// Validação cruzada: cada prova totalmente rotulada é prevista sem ter sido vista.
const rotuladas = itens.filter((p) => p.every((q) => q.area));
let acertos = 0, total = 0;
rotuladas.forEach((prova, i) => {
  const m = treinar(rotuladas.filter((_, j) => j !== i));
  m.prever(prova.map((q) => ({ ...q, area: null }))).forEach((a, k) => { total++; if (a === prova[k]!.area) acertos++; });
});
const precisao = acertos / total;
const modelo = treinar(itens);
const justificativas = lerJustificativas();

mkdirSync("data/oab", { recursive: true });
const relatorio = { precisaoDisciplina: +precisao.toFixed(4), avaliadas: total, questoes: 0, disciplinaAutomatica: 0, semAssunto: 0, comComentario: 0, anuladas: 0, divergencias: [] as string[], descartadas: [] as string[] };

EXAMES.forEach(([raw, pdf, nome, data], i) => {
  const areas = modelo.prever(itens[i]!);
  const { mapa, definitivo } = lerFolha(join(raiz!, caminhoPdf(pdf, true)), provas[i]!.length);
  if (mapa.size !== provas[i]!.length) throw new Error(`${raw}: gabarito oficial com ${mapa.size} de ${provas[i]!.length} itens`);
  const questoes = provas[i]!.flatMap((q, k) => {
    const oficial = mapa.get(q.numero);
    const anulada = q.nula || /[*X]/.test(oficial ?? "");
    const letras = Object.keys(q.alternativas);
    if (!q.enunciado || letras.length !== 4 || letras.some((l) => !q.alternativas[l])) { relatorio.descartadas.push(`${raw} q${q.numero}: estrutura incompleta`); return []; }
    if (!anulada && q.correta !== oficial) { relatorio.divergencias.push(`${raw} q${q.numero}: corpus ${q.correta}, oficial ${oficial}`); return []; }
    const area = areas[k]!;
    const { assunto, subassunto } = classificarAssunto(area, q.enunciado, Object.values(q.alternativas).join(" "));
    const base = justificativas.get(`${raw}/${q.numero}`);
    const aviso = alerta(area, data);
    relatorio.questoes++;
    if (!itens[i]![k]!.area) relatorio.disciplinaAutomatica++;
    if (assunto === SEM_ASSUNTO) relatorio.semAssunto++;
    if (base) relatorio.comComentario++;
    if (anulada) relatorio.anuladas++;
    return [{
      numero: q.numero, tipo: "multipla_escolha", enunciado: q.enunciado, alternativas: q.alternativas,
      gabarito: anulada ? null : q.correta, anulada, disciplina: AREAS[area]!, assunto, subassunto, classificacao: "automatica",
      ...(base && !anulada ? { comentario: `Fundamento da resposta: ${base.join("; ")}.`, comentarioFonte: "Anotação dos autores do corpus oab-exams" } : {}),
      ...(aviso ? { alerta: aviso, desatualizada: area === "CIVIL-PROCEDURE" } : {}),
    }];
  });
  const link = (folha: boolean) => `${URL_CORPUS}/blob/${COMMIT}/${caminhoPdf(pdf, folha)}`;
  writeFileSync(`data/oab/${raw}.json`, JSON.stringify({
    fonte: { nome: "Corpus oab-exams", url: URL_CORPUS, licenca: "MIT" },
    concurso: {
      nome, ano: +data.slice(0, 4),
      banca: raw === "2010-01" ? "CEBRASPE" : "FGV", // 2010.1 foi aplicado pelo CESPE/UnB
      orgao: { nome: "Ordem dos Advogados do Brasil", sigla: "OAB", categoria: "conselho_profissional", esfera: "federal" },
    },
    prova: { nome: `${nome} – 1ª fase, prova objetiva`, cargo: "Advogado (Exame de Ordem)", ano: +data.slice(0, 4), dataAplicacao: data, nivel: "superior", gabaritoStatus: definitivo ? "definitivo" : "preliminar", urlProva: link(false), urlGabarito: link(true) },
    questoes,
  }, null, 1) + "\n");
});
writeFileSync("data/oab/RELATORIO.json", JSON.stringify(relatorio, null, 2) + "\n");
console.log(relatorio);
