import { sql } from "drizzle-orm";
import { db, estados, usuarios } from "@/db";
import { importar } from "@/server/importacao/servico";

/** Conteúdo fictício, usado apenas no banco de testes. Nunca entra em data/. */
export function lote(op: { banca?: string; categoria?: string; uf?: string | null; orgao?: string; ano?: number; prova?: string; questoes: Record<string, unknown>[] }) {
  return {
    fonte: { nome: "TESTE AUTOMATIZADO (fictício)" },
    concurso: { nome: `Concurso fictício ${op.orgao ?? "X"}`, ano: op.ano ?? 2020, banca: op.banca ?? "FGV", orgao: { nome: op.orgao ?? "Órgão fictício", categoria: op.categoria ?? "tribunal", esfera: "estadual", uf: op.uf === undefined ? "SP" : op.uf } },
    prova: { nome: op.prova ?? "Prova fictícia" },
    questoes: op.questoes,
  };
}
export const me = (numero: number, extra: Record<string, unknown> = {}) => ({
  numero, tipo: "multipla_escolha", enunciado: `Enunciado fictício ${numero}`, alternativas: { A: "a", B: "b", C: "c", D: "d" }, gabarito: "A",
  disciplina: "Direito Penal", assunto: "Assunto 1", ...extra,
});
export const ce = (numero: number, extra: Record<string, unknown> = {}) => ({ numero, tipo: "certo_errado", enunciado: `Item fictício ${numero}`, gabarito: "C", disciplina: "Direito Penal", assunto: "Assunto 1", ...extra });

export async function limparBanco() {
  await db.execute(sql`truncate fontes, bancas, estados, municipios, orgaos, concursos, cargos, provas, disciplinas, assuntos, questoes, usuarios, importacoes, tentativas_acesso, pedidos_remocao restart identity cascade`);
  await db.insert(estados).values([{ uf: "SP", nome: "São Paulo" }, { uf: "CE", nome: "Ceará" }]);
}
export async function criarUsuario(email = "a@teste.dev") {
  const [u] = await db.insert(usuarios).values({ nome: "Teste", email, senhaHash: "x" }).returning();
  return u!.id;
}
export const carregar = async (...lotes: unknown[]) => { const r = await importar(lotes); if (r.erros.length) throw new Error(JSON.stringify(r.erros)); return r; };
