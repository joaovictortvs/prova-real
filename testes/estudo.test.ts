import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, questoes, respostas, revisoes, simuladoQuestoes, simulados } from "@/db";
import type { Filtros } from "@/lib/filtros";
import { DIA } from "@/lib/revisao";
import { listarQuestoes, opcoesDeFiltro } from "@/server/estudo/questoes";
import { responder } from "@/server/estudo/respostas";
import { bancoDeRevisao, selecionarRevisao } from "@/server/estudo/revisao";
import { criarSimulado, excluirSimulado, finalizarSimulado, listarSimulados, obterSimulado, salvarItem } from "@/server/estudo/simulados";
import { analisar, desempenhoPor, evolucao, historico, resumo } from "@/server/estudo/estatisticas";
import { carregar, ce, criarUsuario, limparBanco, lote, me } from "./apoio";

let ana: string, bia: string;
const buscar = async (f: Filtros, u = ana) => (await listarQuestoes(f, u, 1, 100)).questoes;
const id = async (campo: "banca" | "disciplina" | "assunto", nome: string) => [Number((await opcoesDeFiltro())[campo].find((o) => o.rotulo === nome)!.valor)];
const base = { titulo: "S", filtros: {}, quantidade: 10, distribuicao: "proporcional", cronometro: "nenhum" } as const;

beforeEach(async () => {
  await limparBanco();
  ana = await criarUsuario("ana@teste.dev"); bia = await criarUsuario("bia@teste.dev");
  await carregar(
    lote({ orgao: "PC SP", categoria: "policia_civil", ano: 2016, banca: "VUNESP", questoes: [me(1, { enunciado: "Sobre o crime de furto e a licitação" }), me(2, { assunto: "Assunto 2", subassunto: "Sub" }), me(3, { disciplina: "Direito Constitucional", assunto: "Controle" })] }),
    lote({ orgao: "PC CE", uf: "CE", categoria: "policia_civil", ano: 2012, banca: "FGV", questoes: [me(1), ce(2)] }),
    lote({ orgao: "TJ SP", categoria: "tribunal", ano: 2021, banca: "FGV", questoes: [me(1, { disciplina: "Direito Constitucional", assunto: "Controle" }), me(2), me(3, { anulada: true, gabarito: null }), me(4, { desatualizada: true })] }),
  );
});

describe("filtros combinados", () => {
  it("Polícia Civil, qualquer estado, Direito Penal, de 2015 a 2026", async () => {
    const r = await buscar({ categoria: ["policia_civil"], disciplina: await id("disciplina", "Direito Penal"), anoDe: 2015, anoAte: 2026 });
    expect(r.map((q) => [q.orgao, q.numero])).toEqual([["PC SP", 1], ["PC SP", 2]]);
  });
  it("FGV, tribunais, Direito Constitucional", async () => {
    const r = await buscar({ banca: await id("banca", "FGV"), categoria: ["tribunal"], disciplina: await id("disciplina", "Direito Constitucional") });
    expect(r).toHaveLength(1);
  });
  it("busca textual sem acento, estado, tipo, assunto com subassunto e código", async () => {
    expect(await buscar({ q: "licitacao" })).toHaveLength(1);
    expect(await buscar({ uf: ["CE"] })).toHaveLength(2);
    expect(await buscar({ tipo: ["certo_errado"] })).toHaveLength(1);
    expect(await buscar({ assunto: await id("assunto", "Assunto 2") })).toHaveLength(1);
    const [q] = await buscar({ uf: ["CE"] });
    expect(await buscar({ q: `Q${q!.id}` })).toHaveLength(1);
    expect(await buscar({ desatualizadas: "nao" })).toHaveLength(8);
  });
  it("situação depende só do próprio usuário e da última resposta", async () => {
    const [q] = await buscar({ uf: ["CE"], tipo: ["certo_errado"] });
    await responder({ usuarioId: ana, questaoId: q!.id, letra: "E", tempoSeg: 5 });
    expect(await buscar({ situacao: "errei" })).toHaveLength(1);
    await responder({ usuarioId: ana, questaoId: q!.id, letra: "C", tempoSeg: 5 });
    expect(await buscar({ situacao: "errei" })).toHaveLength(0);
    expect(await buscar({ situacao: "acertei" })).toHaveLength(1);
    expect(await buscar({ situacao: "resolvidas" }, bia)).toHaveLength(0);
  });
  it("a listagem nunca traz o gabarito", async () => {
    for (const q of await buscar({})) { expect(q).not.toHaveProperty("gabarito"); expect(q).not.toHaveProperty("comentario"); }
  });
});

describe("resposta e banco de revisão", () => {
  it("erro registra o conteúdo mais específico; acerto não cria revisão", async () => {
    const [q1, q2] = await buscar({ categoria: ["policia_civil"], anoDe: 2015 });
    expect(await responder({ usuarioId: ana, questaoId: q1!.id, letra: "A", tempoSeg: 10 })).toMatchObject({ correta: true, entrouNaRevisao: false });
    expect(await bancoDeRevisao(ana)).toHaveLength(0);
    expect(await responder({ usuarioId: ana, questaoId: q2!.id, letra: "B", tempoSeg: 10 })).toMatchObject({ correta: false, gabarito: "A", entrouNaRevisao: true });
    const [r] = await bancoDeRevisao(ana);
    expect(r).toMatchObject({ disciplina: "Direito Penal", assunto: "Assunto 2", subassunto: "Sub", erros: 1, acertos: 0 });
    expect(await bancoDeRevisao(bia)).toHaveLength(0);
  });
  it("anulada não conta como acerto nem erro", async () => {
    const q = (await buscar({})).find((x) => x.anulada)!;
    expect((await responder({ usuarioId: ana, questaoId: q.id, letra: "B", tempoSeg: 1 })).correta).toBeNull();
    expect(await bancoDeRevisao(ana)).toHaveLength(0);
    expect(await resumo(ana)).toMatchObject({ total: 1, acertos: 0, erros: 0 });
  });
  it("recusa alternativa inexistente e não grava nada", async () => {
    const [q] = await buscar({});
    await expect(responder({ usuarioId: ana, questaoId: q!.id, letra: "Z", tempoSeg: 1 })).rejects.toThrow();
    expect(await db.select().from(respostas)).toHaveLength(0);
  });
  it("respostas simultâneas ao mesmo assunto não se perdem", async () => {
    const [q] = await buscar({ uf: ["CE"] });
    await Promise.all(Array.from({ length: 8 }, () => responder({ usuarioId: ana, questaoId: q!.id, letra: "B", tempoSeg: 1 })));
    expect((await bancoDeRevisao(ana))[0]!.erros).toBe(8);
    expect((await db.select().from(questoes).where(eq(questoes.id, q!.id)))[0]).toMatchObject({ totalRespostas: 8, totalAcertos: 0 });
  });
  it("simulado de revisão prioriza o assunto mais errado e perde força com a evolução", async () => {
    await carregar(lote({ orgao: "Extra", prova: "P2", questoes: [...Array(20)].map((_, i) => me(i + 1, { assunto: i < 10 ? "Fraco" : "Melhor" })) }));
    const f = await buscar({ assunto: await id("assunto", "Fraco") }), m = await buscar({ assunto: await id("assunto", "Melhor") });
    const t0 = new Date("2026-01-01T12:00:00Z");
    for (let i = 0; i < 4; i++) await responder({ usuarioId: ana, questaoId: f[i]!.id, letra: "B", tempoSeg: 1, agora: t0 });
    await responder({ usuarioId: ana, questaoId: m[0]!.id, letra: "B", tempoSeg: 1, agora: t0 });
    for (let i = 1; i < 6; i++) await responder({ usuarioId: ana, questaoId: m[i]!.id, letra: "A", tempoSeg: 1, agora: new Date(+t0 + i * 10 * DIA) });
    const itens = await bancoDeRevisao(ana, new Date(+t0 + 60 * DIA));
    expect(itens[0]!.assunto).toBe("Fraco");
    const ids = await selecionarRevisao(db, ana, 8, undefined, new Date(+t0 + 60 * DIA));
    const doFraco = ids.filter((x) => f.some((q) => q.id === x)).length;
    expect(ids).toHaveLength(8); expect(new Set(ids).size).toBe(8);
    expect(doFraco).toBeGreaterThan(4);
    // Entre as do assunto fraco, as inéditas vêm antes das já respondidas.
    expect(f.slice(4).filter((q) => ids.includes(q.id)).length).toBe(Math.min(6, doFraco));
  });
});

describe("simulados", () => {
  it("respeita filtros, exclui anuladas e corrige só ao finalizar", async () => {
    const s = await criarSimulado(ana, { ...base, tipo: "personalizado", filtros: { categoria: ["tribunal"] } });
    expect(s.total).toBe(3);
    const itens = (await obterSimulado(ana, s.id))!.itens;
    await salvarItem(ana, s.id, itens[0]!.questaoId, { letra: "A", tempoSeg: 30 });
    await salvarItem(ana, s.id, itens[1]!.questaoId, { letra: "B", marcada: true, tempoSeg: 20 });
    expect(await db.select().from(respostas)).toHaveLength(0);
    await finalizarSimulado(ana, s.id); await finalizarSimulado(ana, s.id);
    expect(await db.select().from(respostas)).toHaveLength(2);
    expect((await listarSimulados(ana))[0]).toMatchObject({ total: 3, respondidas: 2, acertos: 1 });
    await expect(salvarItem(ana, s.id, itens[2]!.questaoId, { letra: "A" })).rejects.toThrow("já foi finalizado");
  });
  it("distribui por disciplina e equilibra o aleatório", async () => {
    const [penal] = await id("disciplina", "Direito Penal"), [consti] = await id("disciplina", "Direito Constitucional");
    expect((await criarSimulado(ana, { ...base, tipo: "personalizado", distribuicao: "por_disciplina", porDisciplina: { [penal!]: 3, [consti!]: 1 } })).total).toBe(4);
    const e = await criarSimulado(ana, { ...base, tipo: "aleatorio", quantidade: 4, distribuicao: "equilibrada" });
    const linhas = await db.select({ d: questoes.disciplinaId }).from(simuladoQuestoes).innerJoin(questoes, eq(questoes.id, simuladoQuestoes.questaoId)).where(eq(simuladoQuestoes.simuladoId, e.id));
    expect(linhas.filter((l) => l.d === consti)).toHaveLength(2);
  });
  it("não mistura usuários", async () => {
    const s = await criarSimulado(ana, { ...base, tipo: "aleatorio" });
    const q = (await obterSimulado(ana, s.id))!.itens[0]!.questaoId;
    expect(await obterSimulado(bia, s.id)).toBeNull();
    await expect(salvarItem(bia, s.id, q, { letra: "A" })).rejects.toThrow("não encontrado");
    await expect(finalizarSimulado(bia, s.id)).rejects.toThrow("não encontrado");
    await excluirSimulado(bia, s.id);
    expect(await obterSimulado(ana, s.id)).not.toBeNull();
  });
  it("tempo esgotado bloqueia respostas novas", async () => {
    const s = await criarSimulado(ana, { ...base, tipo: "aleatorio", cronometro: "regressivo", limiteMin: 1 });
    const q = (await obterSimulado(ana, s.id))!.itens[0]!.questaoId;
    await db.update(simulados).set({ iniciadoEm: new Date(Date.now() - 120_000) }).where(eq(simulados.id, s.id));
    await expect(salvarItem(ana, s.id, q, { letra: "A" })).rejects.toThrow("tempo");
  });
  it("sem questões, explica o motivo e não cria nada", async () => {
    await expect(criarSimulado(ana, { ...base, tipo: "revisao" })).rejects.toThrow("banco de revisão");
    await expect(criarSimulado(ana, { ...base, tipo: "aleatorio", filtros: { anoDe: 2050 } })).rejects.toThrow("Nenhuma questão");
    expect(await listarSimulados(ana)).toHaveLength(0);
  });
});

describe("estatísticas", () => {
  it("totais, grupos, sequência, evolução e análise batem com as respostas", async () => {
    const agora = new Date("2026-03-10T15:00:00Z");
    const [q] = await buscar({ uf: ["CE"] });
    // 01:30 UTC do dia 10 ainda é dia 9 em Brasília.
    for (const [i, em] of ["2026-03-08T15:00:00Z", "2026-03-10T01:30:00Z", "2026-03-10T14:00:00Z", "2026-03-10T14:10:00Z"].entries())
      await responder({ usuarioId: ana, questaoId: q!.id, letra: i === 0 ? "A" : "B", tempoSeg: 60, agora: new Date(em) });
    await responder({ usuarioId: bia, questaoId: q!.id, letra: "A", tempoSeg: 60, agora });
    expect(await resumo(ana, agora)).toEqual({ total: 4, acertos: 1, erros: 3, tempo: 240, hoje: 2, sequencia: 3 });
    const dias = await evolucao(ana, "dia", agora);
    expect(dias).toHaveLength(30);
    expect(dias.slice(-3)).toEqual([{ inicio: "2026-03-08", acertos: 1, erros: 0, tempoSeg: 60 }, { inicio: "2026-03-09", acertos: 0, erros: 1, tempoSeg: 60 }, { inicio: "2026-03-10", acertos: 0, erros: 2, tempoSeg: 120 }]);
    expect((await evolucao(ana, "semana", agora)).at(-1)).toMatchObject({ inicio: "2026-03-09", erros: 3 });
    expect((await evolucao(ana, "mes", agora)).at(-1)).toMatchObject({ inicio: "2026-03-01", acertos: 1, erros: 3 });
    for (const d of ["disciplina", "assunto", "banca", "concurso"] as const) expect(await desempenhoPor(ana, d)).toMatchObject([{ total: 4, acertos: 1 }]);
    expect((await analisar(ana)).fracos[0]).toMatchObject({ nome: "Assunto 1", detalhe: "Direito Penal", total: 4 });
    expect((await historico(ana, { resultado: "erros" }, 1)).total).toBe(3);
  });
  it("usuário novo recebe zeros, não erros", async () => {
    expect(await resumo(ana)).toMatchObject({ total: 0, sequencia: 0 });
    expect(await analisar(ana)).toEqual({ fracos: [], dominados: [], insuficiente: true });
  });
});

it("excluir a conta apaga os dados pessoais", async () => {
  const [q] = await buscar({ uf: ["CE"] });
  await responder({ usuarioId: ana, questaoId: q!.id, letra: "B", tempoSeg: 1 });
  const { usuarios } = await import("@/db");
  await db.delete(usuarios).where(eq(usuarios.id, ana));
  expect(await db.select().from(respostas)).toHaveLength(0);
  expect(await db.select().from(revisoes).where(and(eq(revisoes.usuarioId, ana)))).toHaveLength(0);
});
