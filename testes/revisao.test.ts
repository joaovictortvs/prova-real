import { describe, expect, it } from "vitest";
import { aoErrarPrimeiraVez, aoResponder, DIA, distribuir, pesoDeEstudo, prioridade } from "@/lib/revisao";

const t0 = new Date("2026-01-01T12:00:00Z");
const depois = (dias: number) => new Date(+t0 + dias * DIA);

describe("revisão espaçada", () => {
  it("agenda para o dia seguinte após um erro", () => {
    expect(aoErrarPrimeiraVez(t0)).toMatchObject({ intervaloDias: 1, proximaEm: depois(1) });
  });
  it("aumenta o intervalo a cada acerto no prazo", () => {
    let e = aoErrarPrimeiraVez(t0);
    const intervalos: number[] = [];
    for (let i = 0; i < 4; i++) { e = aoResponder(e, true, e.proximaEm); intervalos.push(e.intervaloDias); }
    expect(intervalos).toEqual([...intervalos].sort((a, b) => a - b));
    expect(new Set(intervalos).size).toBe(4);
  });
  it("acertos antes do prazo melhoram o domínio sem adiar a revisão", () => {
    const e = aoErrarPrimeiraVez(t0);
    const f = aoResponder(aoResponder(e, true, t0), true, t0);
    expect(f.proximaEm).toEqual(e.proximaEm);
    expect(f.dominio).toBeGreaterThan(e.dominio);
  });
  it("um novo erro volta o intervalo para um dia", () => {
    let e = aoErrarPrimeiraVez(t0);
    e = aoResponder(e, true, depois(1)); e = aoResponder(e, true, depois(5));
    expect(aoResponder(e, false, depois(20))).toMatchObject({ intervaloDias: 1, proximaEm: depois(21) });
  });
  it("a prioridade cai gradualmente com a evolução", () => {
    let e = aoErrarPrimeiraVez(t0);
    const p = [prioridade(e, t0)];
    for (let i = 0; i < 6; i++) { const quando = e.proximaEm; e = aoResponder(e, true, quando); p.push(prioridade(e, quando)); }
    for (let i = 1; i < p.length; i++) expect(p[i]!).toBeLessThan(p[i - 1]!);
    expect(p.at(-1)!).toBeLessThan(20);
  });
  it("revisão atrasada tem prioridade maior que a mesma em dia", () => {
    const e = { ...aoErrarPrimeiraVez(t0), ultimoErroEm: depois(-300) };
    expect(prioridade(e, depois(2))).toBeGreaterThan(prioridade(e, t0));
  });
});

describe("distribuição do simulado de revisão", () => {
  it("dá mais questões ao assunto prioritário e respeita o total", () => {
    const m = distribuir([{ id: 1, prioridade: 80, disponiveis: 50 }, { id: 2, prioridade: 40, disponiveis: 50 }, { id: 3, prioridade: 20, disponiveis: 50 }], 21);
    expect(m.get(1)!).toBeGreaterThan(m.get(2)!); expect(m.get(2)!).toBeGreaterThan(m.get(3)!);
    expect([...m.values()].reduce((a, b) => a + b)).toBe(21);
  });
  it("não passa do disponível e repassa a sobra", () => {
    expect(distribuir([{ id: 1, prioridade: 90, disponiveis: 2 }, { id: 2, prioridade: 10, disponiveis: 5 }], 10)).toEqual(new Map([[1, 2], [2, 5]]));
  });
  it("aceita lista vazia", () => expect(distribuir([], 10).size).toBe(0));
});

it("9 erros em 10 pesam mais que 1 erro em 1", () => expect(pesoDeEstudo(1, 10, 0.5)).toBeGreaterThan(pesoDeEstudo(0, 1, 0.5)));
