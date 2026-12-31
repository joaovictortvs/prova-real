/** Dados de referência (estados, bancas, disciplinas) e provas reais incluídas em data/. */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { bancas, db, disciplinas, estados, pool } from "../src/db";
import { importar, lerArquivo } from "../src/server/importacao/servico";

const ESTADOS = "AC Acre,AL Alagoas,AP Amapá,AM Amazonas,BA Bahia,CE Ceará,DF Distrito Federal,ES Espírito Santo,GO Goiás,MA Maranhão,MT Mato Grosso,MS Mato Grosso do Sul,MG Minas Gerais,PA Pará,PB Paraíba,PR Paraná,PE Pernambuco,PI Piauí,RJ Rio de Janeiro,RN Rio Grande do Norte,RS Rio Grande do Sul,RO Rondônia,RR Roraima,SC Santa Catarina,SP São Paulo,SE Sergipe,TO Tocantins";
const BANCAS: [string, string][] = [
  ["CEBRASPE", "Centro Brasileiro de Pesquisa em Avaliação e Seleção e de Promoção de Eventos (antigo CESPE/UnB)"], ["FGV", "Fundação Getulio Vargas"],
  ["FCC", "Fundação Carlos Chagas"], ["VUNESP", "Fundação para o Vestibular da Universidade Estadual Paulista"], ["Instituto AOCP", "Instituto AOCP"],
  ["IBFC", "Instituto Brasileiro de Formação e Capacitação"], ["Quadrix", "Instituto Quadrix"], ["CESGRANRIO", "Fundação Cesgranrio"], ["IDECAN", "Instituto de Desenvolvimento Educacional, Cultural e Assistencial Nacional"],
];
const DISCIPLINAS = ["Português", "Matemática", "Raciocínio Lógico", "Direito Constitucional", "Direito Administrativo", "Direito Penal", "Direito Processual Penal", "Informática", "Atualidades"];

await db.insert(estados).values(ESTADOS.split(",").map((e) => ({ uf: e.slice(0, 2), nome: e.slice(3) }))).onConflictDoNothing();
await db.insert(bancas).values(BANCAS.map(([sigla, nome]) => ({ sigla, nome }))).onConflictDoNothing();
await db.insert(disciplinas).values(DISCIPLINAS.map((nome) => ({ nome }))).onConflictDoNothing();

// data/extras fica fora do repositório: é para acervos que você tem, mas não quer publicar.
const listar = (pasta: string, filtro: RegExp) => (existsSync(pasta) ? readdirSync(pasta).filter((f) => filtro.test(f)).sort().map((f) => `${pasta}/${f}`) : []);
const lotes = [...listar("data/oab", /^\d{4}.*\.json$/), ...listar("data/fgv", /\.json$/), ...listar("data/extras", /\.json$/)].flatMap((f) => lerArquivo(f, readFileSync(f, "utf8")));
const r = await importar(lotes);
console.log(`${lotes.length} provas: ${r.criadas} questões criadas, ${r.atualizadas} atualizadas, ${r.inalteradas} sem mudança, ${r.erros.length} com erro.`);
for (const e of r.erros) console.log(`  ${e.local}: ${e.mensagem}`);
await pool.end();
