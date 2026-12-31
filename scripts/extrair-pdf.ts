/**
 * Converte um caderno de prova e um gabarito em PDF para o JSON de importação.
 *
 *   npm run extrair:pdf -- caderno.pdf gabarito.pdf metadados.json saida.json [--tipo 1] [--colunas 1|2]
 *
 * Precisa do comando pdftotext (pacote poppler-utils). O resultado é um rascunho:
 * confira o JSON antes de importar. Cobre múltipla escolha com texto; questões com
 * imagem e provas digitalizadas ficam de fora e aparecem na lista de problemas.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { extrairQuestoes, lerGabarito } from "../src/server/importacao/caderno";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { tipo: { type: "string" }, colunas: { type: "string", default: "2" } } });
const [caderno, folha, meta, saida] = positionals;
if (!caderno || !folha || !meta || !saida) { console.error("Uso: npm run extrair:pdf -- caderno.pdf gabarito.pdf metadados.json saida.json [--tipo 1] [--colunas 1|2]"); process.exit(1); }

const rodar = (cmd: string, args: string[]) => {
  try { return execFileSync(cmd, args, { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }).toString(); }
  catch (e) { throw new Error((e as NodeJS.ErrnoException).code === "ENOENT" ? `Instale o poppler-utils: o comando ${cmd} não foi encontrado.` : `Falha ao ler o PDF com ${cmd}.`); }
};
const info = rodar("pdfinfo", [caderno]);
const paginas = Number(info.match(/Pages:\s+(\d+)/)?.[1]);
const [, w, h] = info.match(/Page size:\s+([\d.]+) x ([\d.]+)/) ?? [];
const largura = Math.ceil(Number(w)), altura = Math.ceil(Number(h)), margem = Math.round(altura * 0.06);

// Cada coluna é recortada à parte; cabeçalho e rodapé ficam fora do recorte.
const cols = values.colunas === "1" ? [[0, largura]] : [[0, Math.floor(largura / 2)], [Math.floor(largura / 2), Math.ceil(largura / 2)]];
let texto = "";
for (let p = 1; p <= paginas; p++) for (const [x, l] of cols) texto += rodar("pdftotext", ["-f", `${p}`, "-l", `${p}`, "-x", `${x}`, "-y", `${margem}`, "-W", `${l}`, "-H", `${altura - 2 * margem}`, "-layout", caderno, "-"]).replace(/\n\s*\d{1,3}\s*$/, "") + "\n"; // sem o número da página

const { questoes, problemas } = extrairQuestoes(texto);
const gabarito = lerGabarito(rodar("pdftotext", ["-layout", folha, "-"]), values.tipo ? Number(values.tipo) : undefined);
const metadados = JSON.parse(readFileSync(meta, "utf8"));
const prontas = questoes.flatMap((q) => {
  const g = gabarito.get(q.numero);
  if (!g || (g !== "*" && !(g in q.alternativas))) { problemas.push(`Questão ${q.numero}: sem resposta legível no gabarito.`); return []; }
  return [{ ...q, gabarito: g === "*" ? null : g, anulada: g === "*", disciplina: metadados.disciplinaPadrao ?? "A classificar" }];
});
delete metadados.disciplinaPadrao;
writeFileSync(saida, JSON.stringify({ ...metadados, questoes: prontas }, null, 1) + "\n");
console.log(`${prontas.length} questões gravadas em ${saida}. Revise o arquivo e depois use: npm run importar -- ${saida} --simular`);
for (const p of problemas) console.log(`  ${p}`);
