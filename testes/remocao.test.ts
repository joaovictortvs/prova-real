import { beforeEach, describe, expect, it } from "vitest";
import { importar } from "@/server/importacao/servico";
import { temTextoDeTerceiros } from "@/lib/terceiros";
import { gabaritos, listarQuestoes, opcoesDeFiltro, questoesPorId } from "@/server/estudo/questoes";
import { resumo } from "@/server/estudo/estatisticas";
import { responder } from "@/server/estudo/respostas";
import { bancoDeRevisao, selecionarRevisao } from "@/server/estudo/revisao";
import { db } from "@/db";
import { mudarRetirada, pedidosAbertos, registrarPedido, resolverPedido } from "@/server/remocao";
import { carregar, criarUsuario, limparBanco, lote, me } from "./apoio";

beforeEach(limparBanco);
describe("questão retirada do ar", () => {
  it("some de listas, filtros e revisão, sem conteúdo no histórico e sem mexer nas estatísticas", async () => {
    await carregar(lote({ questoes: [me(1, { comentario: "c", textoApoio: "apoio" })] }));
    const u = await criarUsuario();
    await responder({ usuarioId: u, questaoId: 1, letra: "B", tempoSeg: 1 });
    await mudarRetirada(1, true);
    expect((await listarQuestoes({}, u, 1, 10)).total).toBe(0);
    expect((await listarQuestoes({ q: "Q1" }, u, 1, 10)).total).toBe(0);
    expect((await opcoesDeFiltro()).disciplina[0]!.n).toBe(0);
    expect(await selecionarRevisao(db, u, 5)).toEqual([]);
    expect((await bancoDeRevisao(u))[0]).toMatchObject({ erros: 1, disponiveis: 0 });
    const [q] = await questoesPorId([1], u);
    expect(q).toMatchObject({ retirada: true, textoApoio: null, alternativas: [] });
    expect(q!.enunciado).not.toContain("fictício");
    expect((await gabaritos([1])).get(1)!.comentario).toBeNull();
    expect(await resumo(u)).toMatchObject({ total: 1, erros: 1 });
    await expect(responder({ usuarioId: u, questaoId: 1, letra: "A", tempoSeg: 1 })).rejects.toThrow("não encontrada");
    await importar([lote({ questoes: [me(1, { enunciado: "novo" })] })]);
    expect((await listarQuestoes({}, u, 1, 10)).total).toBe(0); // reimportar não devolve ao ar
    await mudarRetirada(1, false);
    expect((await listarQuestoes({}, u, 1, 10)).total).toBe(1);
  });
  it("pedidos: registra, limita por IP e resolve", async () => {
    const d = { nome: "Autora", email: "a@teste.dev", questoes: "Q1", motivo: "texto meu" };
    const id = await registrarPedido(d, "1");
    for (let i = 0; i < 4; i++) await registrarPedido(d, "1");
    await expect(registrarPedido(d, "1")).rejects.toThrow("Muitos pedidos");
    await resolverPedido(id);
    expect(await pedidosAbertos()).toHaveLength(4);
  });
});
it("identifica texto de terceiros", () => {
  const q = { disciplina: "Português", textoApoio: null, enunciado: "Frase curta." };
  expect(temTextoDeTerceiros(q)).toBe(false);
  expect(temTextoDeTerceiros({ ...q, textoApoio: "Notícia" })).toBe(true);
  expect(temTextoDeTerceiros({ ...q, enunciado: "x".repeat(800) })).toBe(true);
  expect(temTextoDeTerceiros({ ...q, disciplina: "Atualidades", enunciado: "Trecho. Disponível em: site" })).toBe(true);
  expect(temTextoDeTerceiros({ disciplina: "Tecnologia da Informação", textoApoio: "Cenário da empresa", enunciado: "GET https://api" })).toBe(false);
});
