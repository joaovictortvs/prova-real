import { describe, expect, it } from "vitest";
import { lerUrl, paraUrl } from "@/lib/filtros";

describe("filtros na URL", () => {
  it("ida e volta preserva os valores", () => {
    const f = { categoria: ["policia_civil" as const], disciplina: [3, 5], anoDe: 2015, anoAte: 2026, q: "furto qualificado" };
    const p = new URLSearchParams(paraUrl(f));
    const obj = Object.fromEntries([...new Set(p.keys())].map((k) => [k, p.getAll(k)]));
    expect(lerUrl(obj)).toEqual(f);
  });
  it("ignora valores inválidos sem quebrar", () => {
    expect(lerUrl({ banca: ["1;drop table"], anoDe: "abc", categoria: "inexistente", situacao: "x", uf: "ce" })).toEqual({});
  });
});
