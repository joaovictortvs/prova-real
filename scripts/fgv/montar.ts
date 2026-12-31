/**
 * Transforma a saída de extrair.py no formato de importação.
 * Uso: npx tsx scripts/fgv/montar.ts extraidas.json <saida.json ou pasta> [--sem-textos-de-terceiros]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { treinar, type Item } from "../oab/disciplinas";
import { AREAS, classificarAssunto, REGRAS, SEM_ASSUNTO } from "../oab/taxonomia";
import { REGRAS_GERAIS } from "./assuntos";
import { temTextoDeTerceiros } from "../../src/lib/terceiros";

type Extraida = { numero: number; secao: string | null; textoApoio: string | null; enunciado: string; alternativas: Record<string, string> };
type Prova = { id: string; total: number; cabecalho: string | null; definitivo: boolean; data: string | null; gabarito: Record<string, string> | null; questoes: Extraida[] };
type Orgao = [nome: string, sigla: string, categoria: string, esfera: string, uf: string | null, municipio?: string];

// Chave: fim do nome da pasta, antes de "-fgv-ano".
const ORGAOS: Record<string, Orgao> = {
  banestes: ["Banco do Estado do Espírito Santo", "BANESTES", "orgao_estadual", "estadual", "ES"], "tj-ro": ["Tribunal de Justiça de Rondônia", "TJ-RO", "tribunal", "estadual", "RO"],
  "senado-federal": ["Senado Federal", "Senado", "orgao_federal", "federal", null], "tj-dft": ["Tribunal de Justiça do Distrito Federal e dos Territórios", "TJDFT", "tribunal", "federal", "DF"],
  "dpe-rs": ["Defensoria Pública do Estado do Rio Grande do Sul", "DPE-RS", "orgao_estadual", "estadual", "RS"], "tj-ap": ["Tribunal de Justiça do Amapá", "TJ-AP", "tribunal", "estadual", "AP"],
  "tj-se": ["Tribunal de Justiça de Sergipe", "TJ-SE", "tribunal", "estadual", "SE"], cvm: ["Comissão de Valores Mobiliários", "CVM", "orgao_federal", "federal", null],
  dataprev: ["Empresa de Tecnologia e Informações da Previdência", "Dataprev", "orgao_federal", "federal", null], "tj-ms": ["Tribunal de Justiça de Mato Grosso do Sul", "TJ-MS", "tribunal", "estadual", "MS"],
  "tj-rr": ["Tribunal de Justiça de Roraima", "TJ-RR", "tribunal", "estadual", "RR"], "tce-pa": ["Tribunal de Contas do Estado do Pará", "TCE-PA", "tribunal", "estadual", "PA"],
  mpu: ["Ministério Público da União", "MPU", "ministerio_publico", "federal", null], "dpe-ro": ["Defensoria Pública do Estado de Rondônia", "DPE-RO", "orgao_estadual", "estadual", "RO"],
  alego: ["Assembleia Legislativa do Estado de Goiás", "ALEGO", "orgao_estadual", "estadual", "GO"], epe: ["Empresa de Pesquisa Energética", "EPE", "orgao_federal", "federal", null],
  "trf-1": ["Tribunal Regional Federal da 1ª Região", "TRF1", "tribunal", "federal", null], "ale-am": ["Assembleia Legislativa do Estado do Amazonas", "ALEAM", "orgao_estadual", "estadual", "AM"],
  "camara-dos-deputados": ["Câmara dos Deputados", "Câmara", "orgao_federal", "federal", null], "tce-go": ["Tribunal de Contas do Estado de Goiás", "TCE-GO", "tribunal", "estadual", "GO"],
  "tj-mt": ["Tribunal de Justiça de Mato Grosso", "TJ-MT", "tribunal", "estadual", "MT"], "tce-pe": ["Tribunal de Contas do Estado de Pernambuco", "TCE-PE", "tribunal", "estadual", "PE"],
  ebserh: ["Empresa Brasileira de Serviços Hospitalares", "EBSERH", "orgao_federal", "federal", null], "tj-sc": ["Tribunal de Justiça de Santa Catarina", "TJ-SC", "tribunal", "estadual", "SC"],
  "ale-to": ["Assembleia Legislativa do Estado do Tocantins", "ALETO", "orgao_estadual", "estadual", "TO"], alep: ["Assembleia Legislativa do Estado do Paraná", "ALEP", "orgao_estadual", "estadual", "PR"],
  alesc: ["Assembleia Legislativa do Estado de Santa Catarina", "ALESC", "orgao_estadual", "estadual", "SC"], "camara-de-fortaleza-ce": ["Câmara Municipal de Fortaleza", "CMFor", "outro", "municipal", "CE", "Fortaleza"],
  dnit: ["Departamento Nacional de Infraestrutura de Transportes", "DNIT", "orgao_federal", "federal", null], "prefeitura-macae-rj-macaeprev": ["Instituto de Previdência do Município de Macaé", "MACAEPREV", "prefeitura", "municipal", "RJ", "Macaé"],
  "prefeitura-sao-jose-dos-campos-sp": ["Prefeitura de São José dos Campos", "PMSJC", "prefeitura", "municipal", "SP", "São José dos Campos"], "trt-da-24-regiao": ["Tribunal Regional do Trabalho da 24ª Região", "TRT24", "tribunal", "federal", "MS"],
  "trt-13": ["Tribunal Regional do Trabalho da 13ª Região", "TRT13", "tribunal", "federal", "PB"], "trt-16": ["Tribunal Regional do Trabalho da 16ª Região", "TRT16", "tribunal", "federal", "MA"],
  "tce-to": ["Tribunal de Contas do Estado do Tocantins", "TCE-TO", "tribunal", "estadual", "TO"], "mp-sc": ["Ministério Público de Santa Catarina", "MPSC", "ministerio_publico", "estadual", "SC"],
  "sead-ap": ["Polícia Científica do Amapá (SEAD-AP)", "SEAD-AP", "orgao_estadual", "estadual", "AP"], alema: ["Assembleia Legislativa do Estado do Maranhão", "ALEMA", "orgao_estadual", "estadual", "MA"],
  "pgm-rj": ["Procuradoria-Geral do Município do Rio de Janeiro", "PGM-RJ", "prefeitura", "municipal", "RJ", "Rio de Janeiro"], "tj-rn": ["Tribunal de Justiça do Rio Grande do Norte", "TJ-RN", "tribunal", "estadual", "RN"],
};
const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TI = "Tecnologia da Informação";
/** null: o título junta matérias diferentes, e o classificador decide. */
function disciplina(secao: string | null): string | null {
  const s = simples(secao ?? "").replace(/\s*\/\s*/g, " ").replace(/\s+/g, " ");
  if (!s || /atencao|enunciado|valor publico/.test(s)) return null;
  const regras: [RegExp, string | null][] = [
    [/portugues/, "Português"], [/ingles/, "Língua Inglesa"], [/raciocinio/, "Raciocínio Lógico"], [/^(?:.* )?matematica$/, "Matemática"], [/estatistica/, "Estatística"],
    [/sustentab/, "Sustentabilidade"], [/financeir.*orcament|direito financeiro/, "Administração Financeira e Orçamentária"], [/controle externo|auditoria govern/, "Controle Externo e Auditoria"],
    [/contabil/, "Contabilidade Pública"], [/etica no servico.*regimento/, "Legislação Específica"], [/administracao publica|politicas publicas|etica/, "Administração Pública"], [/direitos humanos|acessib/, "Direitos Humanos"],
    [/previdenciario/, "Direito Previdenciário"], [/process\w+ civil/, "Direito Processual Civil"], [/direito civil/, "Direito Civil"], [/protecao de dados|seguranca da informacao e protecao/, TI],
    [/^atualidades$/, "Atualidades"], [/historia|geograf|realidade etnica/, "História, Geografia e Atualidades"], [/bancario|mobiliari/, "Conhecimentos Bancários e Mercado Financeiro"],
    [/constitucional.*administrativ|administrativ.*constitucional|regimento.*constitucional|constitucional.*regimento/, null], [/constituicao do estado|regimento|organica|normas especificas|legislacao (?:institucional|do estado|municipal|ebserh|especifica$|do sus)/, "Legislação Específica"],
    [/constitucional/, "Direito Constitucional"], [/administrativ/, "Direito Administrativo"], [/direito|juridic|legislacao/, null], [/nocoes de informatica|^informatica$/, "Informática"],
    [/especific|sistema|rede|dados|software|infraestrutura|governanca|arquitetura|programador|desenvolv|servidores|seguranca|\bti\b|web|bens e servicos/, TI],
  ];
  return regras.find(([r]) => r.test(s))?.[1] ?? null;
}

/** Algumas provas põem crimes e processo penal dentro dos conhecimentos específicos. */
function materia(q: Extraida) {
  const t = `${q.enunciado} ${Object.values(q.alternativas).join(" ")}`, d = disciplina(q.secao);
  if (d === "Português" || d === "Raciocínio Lógico" || d === "Língua Inglesa") return d;
  if (/C[óo]digo de Processo Penal/i.test(t)) return "Direito Processual Penal";
  if (/C[óo]digo Penal|crimes? de (?:peculato|concuss|corrup|prevarica|falsidade|inser[çc])|responder[áa] pel\w+(?:\(s\))? crime/i.test(t)) return "Direito Penal";
  return d;
}

const provas = (JSON.parse(readFileSync(process.argv[2]!, "utf8")) as Prova[]).filter((p) => p.gabarito);

// Cargos do mesmo concurso repetem as questões comuns: fica só a primeira ocorrência.
const vistas = new Set<string>();
let repetidas = 0;
for (const p of provas) p.questoes = p.questoes.filter((q) => {
  const k = simples(q.enunciado + Object.values(q.alternativas).join("")).replace(/[^a-z0-9]/g, "");
  if (vistas.has(k)) { repetidas++; return false; }
  vistas.add(k); return true;
});

const itens: Item[][] = provas.map((p) => p.questoes.map((q) => ({ texto: `${q.enunciado} ${Object.values(q.alternativas).join(" ")}`, area: materia(q) })));
// Validação cruzada em 5 partes, só com questões cuja disciplina vem do título da seção.
let certos = 0, total = 0;
for (let k = 0; k < 5; k++) {
  const m = treinar(itens.filter((_, i) => i % 5 !== k));
  itens.forEach((prova, i) => { if (i % 5 === k) m.prever(prova.map((q) => ({ ...q, area: null }))).forEach((a, j) => { const r = prova[j]!.area; if (r) { total++; if (r === a) certos++; } }); });
}
const modelo = treinar(itens);
const areaPorNome = Object.fromEntries(Object.entries(AREAS).map(([k, v]) => [v, k]));
Object.assign(REGRAS, REGRAS_GERAIS, { Informática: REGRAS_GERAIS[TI] });

const cargo = (p: Prova) => {
  let c = p.cabecalho!.replace(/[\s–-]*(?:prova\s+)?(?:prova|tipo)\s*0?\d.*$/i, "").replace(/\s[-–]\s\d\s[-–]\sTurno.*$/i, "").replace(/^[A-Z]\d{2}\s*-\s*/, "").replace(/\s+/g, " ").trim();
  const inicio = simples(c).search(/\b(?:analista|tecnico de|auditor|perito|consultor|agente|ati\b)/);
  if (inicio > 0) c = c.slice(inicio);
  c = c.replace(/^(?:[\p{Lu}\d()\/]+\s+){2,}(?=\p{Lu}\p{Ll})/u, ""); // cabeçalho repetido em maiúsculas
  if (c === c.toUpperCase()) c = c.toLowerCase().replace(/(^|[\s(–-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E|Em)\b/g, (x) => x.toLowerCase()).replace(/\bIii\b/, "III");
  return c.replace(/^Ati\b|^ATI\b/, "Analista de Tecnologia da Informação");
};
const cont: Record<string, number> = {}, semAssunto = { n: 0 }, automatica = { n: 0 }, anuladas = { n: 0 };
const lotes = provas.map((p, i) => {
  const ano = Number(p.id.match(/-fgv-(\d{4})$/)![1]);
  const chave = Object.keys(ORGAOS).filter((k) => p.id.endsWith(`-${k}-fgv-${ano}`)).sort((a, b) => b.length - a.length)[0];
  if (!chave) throw new Error(`Órgão não mapeado: ${p.id}`);
  const [nome, sigla, categoria, esfera, uf, municipio] = ORGAOS[chave]!;
  const areas = modelo.prever(itens[i]!);
  const cg = cargo(p);
  return {
    fonte: { nome: "Cadernos oficiais da FGV", url: "https://conhecimento.fgv.br/concursos", licenca: "Prova divulgada pela banca; sem licença aberta declarada" },
    concurso: { nome: `${sigla} ${ano}`, ano, banca: "FGV", orgao: { nome, sigla, categoria, esfera, uf, municipio: municipio ?? null } },
    prova: { nome: `${sigla} ${ano} – ${cg}${/-(manha|tarde)-/.test(p.id) ? ` (${p.id.includes("-manha-") ? "manhã" : "tarde"})` : ""}`, cargo: cg, ano: p.data ? Number(p.data.slice(0, 4)) : ano, dataAplicacao: p.data, nivel: "superior", gabaritoStatus: p.definitivo ? "definitivo" : "preliminar" },
    questoes: p.questoes.flatMap((q, j) => {
      const g = p.gabarito![q.numero];
      if (!g) return [];
      const d = areas[j]!, regra = areaPorNome[d] ?? d;
      const { assunto, subassunto } = REGRAS[regra] ? classificarAssunto(regra, q.enunciado, Object.values(q.alternativas).join(" ")) : { assunto: d === "Legislação Específica" ? `Normas de ${sigla}` : "Geral", subassunto: null };
      cont[d] = (cont[d] ?? 0) + 1;
      if (assunto === SEM_ASSUNTO) semAssunto.n++;
      if (!itens[i]![j]!.area) automatica.n++;
      if (g === "*") anuladas.n++;
      return [{ numero: q.numero, tipo: "multipla_escolha", textoApoio: q.textoApoio, enunciado: q.enunciado, alternativas: q.alternativas, gabarito: g === "*" ? null : g, anulada: g === "*", disciplina: d, assunto, subassunto, classificacao: "automatica" }];
    }),
  };
}).map((l, i) => ({ arquivo: provas[i]!.id.replace(/^(\d+)_(.*)-fgv-(\d{4})$/, "$3-$1-$2").slice(0, 90), ...l })).filter((l) => l.questoes.length);
// Versão para site público: sem notícias, poemas e trechos de livros reproduzidos nas questões.
if (process.argv.includes("--sem-textos-de-terceiros")) {
  const antes = lotes.reduce((s, l) => s + l.questoes.length, 0);
  for (const l of lotes) l.questoes = l.questoes.filter((q) => !temTextoDeTerceiros(q));
  console.log(`${antes - lotes.reduce((s, l) => s + l.questoes.length, 0)} questões com texto de terceiros ficaram de fora.`);
}
const destino = process.argv[3]!;
if (destino.endsWith(".json")) writeFileSync(destino, JSON.stringify(lotes.map(({ arquivo: _, ...l }) => l), null, 1) + "\n");
else {
  // Uma pasta: um arquivo por prova, mais fácil de revisar no Git.
  mkdirSync(destino, { recursive: true });
  for (const { arquivo, ...l } of lotes) if (l.questoes.length) writeFileSync(`${destino}/${arquivo}.json`, JSON.stringify(l, null, 1) + "\n");
}
console.log({ provas: lotes.length, questoes: lotes.reduce((s, l) => s + l.questoes.length, 0), repetidas, precisaoClassificador: +(certos / total).toFixed(3), disciplinaPeloClassificador: automatica.n, semAssunto: semAssunto.n, anuladas: anuladas.n });
console.log(Object.entries(cont).sort((a, b) => b[1] - a[1]));
for (const l of lotes) console.log(l.prova.dataAplicacao, l.prova.nome, l.questoes.length);
