import { beforeEach, describe, expect, it } from "vitest";
import { db, recuperacoes, sessoes, usuarios } from "@/db";
import * as c from "@/server/contas/servico";
import { limparBanco } from "./apoio";

const d = { nome: "Ana", email: "Ana@Teste.dev", senha: "senha-de-teste-1" };
beforeEach(limparBanco);

describe("contas", () => {
  it("cadastra, entra sem diferenciar maiúsculas no e-mail e lê a sessão", async () => {
    const id = await c.cadastrar(d, "1");
    expect(await c.autenticar("ana@teste.dev", d.senha, "1")).toBe(id);
    const { token } = await c.criarSessao(id);
    expect(await c.lerSessao(token)).toMatchObject({ id, papel: "estudante", preferencias: { metaDiaria: 20 } });
    expect(await c.lerSessao("outro")).toBeNull();
    const [u] = await db.select().from(usuarios);
    expect(u!.senhaHash).not.toContain(d.senha);
    expect((await db.select().from(sessoes))[0]!.tokenHash).not.toBe(token);
  });
  it("recusa e-mail repetido, mesmo em cadastros simultâneos", async () => {
    const r = await Promise.allSettled([c.cadastrar(d, "1"), c.cadastrar({ ...d, email: "ana@teste.dev" }, "1")]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.select().from(usuarios)).toHaveLength(1);
  });
  it("mesma mensagem para senha errada e conta inexistente", async () => {
    await c.cadastrar(d, "1");
    await expect(c.autenticar(d.email, "errada", "1")).rejects.toThrow("E-mail ou senha incorretos.");
    await expect(c.autenticar("x@teste.dev", "errada", "1")).rejects.toThrow("E-mail ou senha incorretos.");
  });
  it("bloqueia após 8 erros, inclusive com a senha certa", async () => {
    await c.cadastrar(d, "1");
    for (let i = 0; i < 8; i++) await c.autenticar(d.email, "errada", "1").catch(() => {});
    await expect(c.autenticar(d.email, d.senha, "1")).rejects.toThrow("Muitas tentativas");
  });
  it("recuperação: link de uso único que encerra as sessões abertas", async () => {
    const id = await c.cadastrar(d, "1");
    const { token: sessao } = await c.criarSessao(id);
    expect(await c.pedirRecuperacao("ninguem@teste.dev", "1")).toBeNull();
    const { token } = (await c.pedirRecuperacao(d.email, "1"))!;
    await c.redefinirSenha(token, "nova-senha-123");
    expect(await c.lerSessao(sessao)).toBeNull();
    expect(await c.autenticar(d.email, "nova-senha-123", "1")).toBe(id);
    await expect(c.redefinirSenha(token, "outra-senha-1")).rejects.toThrow("já foi usado ou venceu");
  });
  it("link vencido não funciona", async () => {
    await c.cadastrar(d, "1");
    const { token } = (await c.pedirRecuperacao(d.email, "1"))!;
    await db.update(recuperacoes).set({ expiraEm: new Date(Date.now() - 1000) });
    await expect(c.redefinirSenha(token, "nova-senha-123")).rejects.toThrow("venceu");
  });
  it("trocar a senha exige a atual e mantém só a sessão em uso", async () => {
    const id = await c.cadastrar(d, "1");
    const a = await c.criarSessao(id), b = await c.criarSessao(id);
    await expect(c.trocarSenha(id, "errada", "nova-senha-123", a.token)).rejects.toThrow("incorreta");
    await c.trocarSenha(id, d.senha, "nova-senha-123", a.token);
    expect(await c.lerSessao(a.token)).not.toBeNull(); expect(await c.lerSessao(b.token)).toBeNull();
  });
});
