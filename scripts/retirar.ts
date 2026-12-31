/**
 * Retira questões do ar (ou devolve) sem apagar respostas nem simulados.
 *   npm run retirar -- Q12 Q340                          questões avulsas
 *   npm run retirar -- --textos-de-terceiros "<fonte>"   as que reproduzem notícias, poemas, livros
 *   Acrescente --devolver para desfazer ou --simular para só contar.
 */
import "dotenv/config";
import { eq, inArray } from "drizzle-orm";
import { parseArgs } from "node:util";
import { concursos, db, disciplinas, fontes, pool, provas, questoes } from "../src/db";
import { temTextoDeTerceiros } from "../src/lib/terceiros";

const { values: v, positionals } = parseArgs({ allowPositionals: true, options: { "textos-de-terceiros": { type: "string" }, devolver: { type: "boolean" }, simular: { type: "boolean" } } });
let ids = positionals.flatMap((p) => { const m = p.match(/^q?(\d+)$/i); return m ? [Number(m[1])] : []; });
if (v["textos-de-terceiros"]) {
  const linhas = await db.select({ id: questoes.id, enunciado: questoes.enunciado, textoApoio: questoes.textoApoio, disciplina: disciplinas.nome }).from(questoes)
    .innerJoin(disciplinas, eq(disciplinas.id, questoes.disciplinaId)).innerJoin(provas, eq(provas.id, questoes.provaId)).innerJoin(concursos, eq(concursos.id, provas.concursoId))
    .innerJoin(fontes, eq(fontes.id, provas.fonteId)).where(eq(fontes.nome, v["textos-de-terceiros"]));
  if (!linhas.length) console.log(`Nenhuma questão da fonte "${v["textos-de-terceiros"]}". Os nomes aparecem em /fontes.`);
  ids = ids.concat(linhas.filter(temTextoDeTerceiros).map((q) => q.id));
}
if (ids.length && !v.simular) await db.update(questoes).set({ retirada: !v.devolver, atualizadaEm: new Date() }).where(inArray(questoes.id, ids));
console.log(`${ids.length} questões ${v.simular ? "seriam alteradas (simulação)" : v.devolver ? "devolvidas ao ar" : "retiradas do ar"}.`);
await pool.end();
