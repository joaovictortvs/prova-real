/** npm run importar -- arquivo.json outro.csv [--simular] */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { importacoes, db, pool } from "../src/db";
import { importar, lerArquivo } from "../src/server/importacao/servico";

const args = process.argv.slice(2);
const simular = args.includes("--simular");
const arquivos = args.filter((a) => !a.startsWith("--"));
if (!arquivos.length) { console.error("Uso: npm run importar -- <arquivo.json|arquivo.csv> [--simular]"); process.exit(1); }

let falhou = false;
for (const arquivo of arquivos) {
  const nome = basename(arquivo);
  const r = await importar(lerArquivo(nome, readFileSync(arquivo, "utf8")), { simular });
  if (!simular) await db.insert(importacoes).values({ arquivo: nome, ...r });
  console.log(`${nome}: ${r.criadas} criadas, ${r.atualizadas} atualizadas, ${r.inalteradas} sem mudança, ${r.erros.length} com erro${simular ? " (simulação, nada foi gravado)" : ""}`);
  for (const e of r.erros) { falhou = true; console.log(`  ${e.local}: ${e.mensagem}`); }
}
await pool.end();
process.exitCode = falhou ? 1 : 0;
