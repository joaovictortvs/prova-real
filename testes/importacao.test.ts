import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { alternativas, db, questoes, respostas } from "@/db";
import { responder } from "@/server/estudo/respostas";
import { COLUNAS } from "@/server/importacao/csv";
import { importar, lerArquivo } from "@/server/importacao/servico";
import { criarUsuario, limparBanco, lote, me } from "./apoio";

beforeEach(limparBanco);
const linha = (v: Record<string, string>) => COLUNAS.map((c) => `"${(v[c] ?? "").replaceAll('"', '""')}"`).join(";");

describe("importação", () => {
  it("é idempotente e atualiza o que mudou", async () => {
    expect(await importar([lote({ questoes: [me(1), me(2)] })])).toMatchObject({ criadas: 2 });
    expect(await importar([lote({ questoes: [me(1), me(2)] })])).toMatchObject({ criadas: 0, inalteradas: 2 });
    expect(await importar([lote({ questoes: [me(1, { alternativas: { A: "nova", B: "b" } }), me(2)] })])).toMatchObject({ atualizadas: 1, inalteradas: 1 });
    expect(await db.select().from(alternativas)).toHaveLength(6);
  });
  it("simulação não grava nada", async () => {
    expect(await importar([lote({ questoes: [me(1)] })], { simular: true })).toMatchObject({ criadas: 1 });
    expect(await db.select().from(questoes)).toHaveLength(0);
  });
  it("rejeita só as questões com problema e diz qual é", async () => {
    const r = await importar([lote({ questoes: [me(1), me(1), me(2, { gabarito: "E" }), me(3, { gabarito: null }), me(4, { alternativas: { A: "a", C: "c" } }), me(5, { enunciado: " " })] })]);
    expect(r.criadas).toBe(1);
    expect(r.erros.map((e) => e.mensagem)).toEqual([expect.stringContaining("repetido"), expect.stringContaining("não está entre"), expect.stringContaining("obrigatório"), expect.stringContaining("sem pular"), expect.stringContaining("vazio")]);
  });
  it("exige a fonte e recusa links perigosos", async () => {
    const l = lote({ questoes: [me(1)] });
    expect((await importar([{ ...l, fonte: { nome: "" } }])).erros[0]!.mensagem).toContain("fonte.nome");
    expect((await importar([{ ...l, prova: { nome: "P", urlProva: "javascript:alert(1)" } }])).erros).toHaveLength(1);
  });
  it("mantém a classificação corrigida à mão", async () => {
    await importar([lote({ questoes: [me(1, { classificacao: "automatica" })] })]);
    await db.update(questoes).set({ classificacao: "manual" });
    await importar([lote({ questoes: [me(1, { classificacao: "automatica", assunto: "Outro", comentario: "novo" })] })]);
    expect((await db.select().from(questoes))[0]).toMatchObject({ classificacao: "manual", comentario: "novo", assuntoId: 1 });
  });
  it("mudança de gabarito refaz a correção das respostas", async () => {
    await importar([lote({ questoes: [me(1)] })]);
    const u = await criarUsuario();
    await responder({ usuarioId: u, questaoId: 1, letra: "B", tempoSeg: 1 });
    await importar([lote({ questoes: [me(1, { gabarito: "B" })] })]);
    expect((await db.select().from(respostas))[0]!.correta).toBe(true);
    await importar([lote({ questoes: [me(1, { anulada: true })] })]);
    expect((await db.select().from(respostas))[0]!.correta).toBeNull();
    expect((await db.select().from(questoes).where(eq(questoes.id, 1)))[0]!.totalRespostas).toBe(0);
  });
  it("lê CSV com ponto e vírgula, aspas e quebra de linha, agrupando por prova", async () => {
    const b = { fonte_nome: "TESTE (fictício)", concurso: "C", ano: "2020", banca: "IBFC", orgao: "Pref. X", orgao_categoria: "prefeitura", esfera: "municipal", uf: "sp", municipio: "Campinas", disciplina: "Português", tipo: "certo_errado" };
    const csv = "\uFEFF" + [COLUNAS.join(";"), linha({ ...b, prova: "P1", numero: "1", enunciado: 'Linha 1\nLinha "2"; fim', gabarito: "certo" }), linha({ ...b, prova: "P2", numero: "1", enunciado: "x", anulada: "sim" })].join("\n");
    const lotes = lerArquivo("a.csv", csv);
    expect(lotes).toHaveLength(2);
    expect(await importar(lotes)).toMatchObject({ criadas: 2, erros: [] });
    expect((await db.select().from(questoes))[0]).toMatchObject({ enunciado: 'Linha 1\nLinha "2"; fim', gabarito: "C" });
  });
  it("explica arquivos ilegíveis", () => {
    expect(() => lerArquivo("a.json", "{")).toThrow("Não foi possível ler");
    expect(() => lerArquivo("a.xlsx", "")).toThrow("Formato não aceito");
    expect(() => lerArquivo("a.csv", "x,y\n1,2")).toThrow("Faltam colunas");
  });
  it("o modelo CSV distribuído com o projeto tem as colunas certas", () => {
    expect(readFileSync("public/modelo-importacao.csv", "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)[0]!.split(";")).toEqual([...COLUNAS]);
  });
});
