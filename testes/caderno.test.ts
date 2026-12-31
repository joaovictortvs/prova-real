import { expect, it } from "vitest";
import { extrairQuestoes, lerGabarito } from "@/server/importacao/caderno";

const q = (t: string) => `${t}\nTexto fictício\nem duas linhas.\n\nAssinale a correta.\nA) um\nB) dois\ncontinuação\nC) três\nD) quatro\n`;
it("separa enunciado e alternativas e relata o que falta", () => {
  const r = extrairQuestoes(`Instruções\na) item\n${q("Questão 1")}\n7\n${q("Questão 3")}${"Questão 4\nSó imagem\n"}`);
  expect(r.questoes.map((x) => x.numero)).toEqual([1, 3]);
  expect(r.questoes[0]).toMatchObject({ enunciado: "Texto fictício em duas linhas.\n\nAssinale a correta.", alternativas: { A: "um", B: "dois continuação", C: "três" } });
  expect(r.problemas).toEqual([expect.stringContaining("Questão 4: enunciado ou alternativas incompletos"), "Questão 2: não encontrada."]);
});
it("aceita numeração sem a palavra questão", () => expect(extrairQuestoes(`${q("1")}${q("2.")}`).questoes).toHaveLength(2));
it("lê gabarito em linhas, com anuladas e por tipo de caderno", () => {
  const t = "TIPO 1\n1 2 3 4 5\nA B* C D *\nTIPO 2\n1 2 3 4 5\nB B B B B";
  expect([...lerGabarito(t, 1).values()]).toEqual(["A", "*", "C", "D", "*"]);
  expect(lerGabarito(t, 2).get(1)).toBe("B");
  expect([...lerGabarito("1 - A; 2 - E; 3 - C")]).toEqual([[1, "A"], [2, "E"], [3, "C"]]);
});
