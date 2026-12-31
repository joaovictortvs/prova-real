"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { enviarRecuperacao } from "@/server/contas/email";
import * as contas from "@/server/contas/servico";
import { abrirSessao, exigirUsuario, fecharSessao, ipDoCliente, tokenDaSessao } from "@/server/contas/sessao";

export type Estado = { erro?: string; ok?: string; valores?: Record<string, string>; destino?: string };
const email = z.string().trim().max(254).pipe(z.email("Digite um e-mail válido, como nome@exemplo.com."));
const senhaNova = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(200, "A senha pode ter no máximo 200 caracteres.");

/** Valida o formulário, executa e transforma erros esperados em mensagem. */
async function executar<T extends z.ZodType>(schema: T, fd: FormData, fazer: (d: z.infer<T>) => Promise<Estado | void>): Promise<Estado> {
  const bruto = Object.fromEntries([...fd].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const valores = Object.fromEntries(Object.entries(bruto).filter(([k]) => !/senha|token/i.test(k)));
  const d = schema.safeParse(bruto);
  if (!d.success) return { erro: d.error.issues[0]!.message, valores };
  try {
    return (await fazer(d.data)) ?? {};
  } catch (e) {
    if (e instanceof contas.ErroDeConta) return { erro: e.message, valores };
    throw e;
  }
}

export async function cadastrar(_: Estado, fd: FormData): Promise<Estado> {
  const r = await executar(z.object({ nome: z.string().trim().min(2, "Digite seu nome.").max(120), email, senha: senhaNova }), fd, async (d) => {
    await abrirSessao(await contas.cadastrar(d, await ipDoCliente()));
  });
  if (!r.erro) redirect("/painel");
  return r;
}
export async function entrar(_: Estado, fd: FormData): Promise<Estado> {
  const r = await executar(z.object({ email, senha: z.string().min(1, "Digite sua senha.").max(200) }), fd, async (d) => {
    await abrirSessao(await contas.autenticar(d.email, d.senha, await ipDoCliente()));
  });
  if (!r.erro) redirect("/painel");
  return r;
}
export async function sair() { await fecharSessao(); redirect("/entrar"); }

export async function recuperar(_: Estado, fd: FormData): Promise<Estado> {
  return executar(z.object({ email }), fd, async (d) => {
    const r = await contas.pedirRecuperacao(d.email, await ipDoCliente());
    // Falha de envio vai para o log: mostrá-la aqui revelaria que a conta existe.
    if (r) await enviarRecuperacao(r).catch((e) => console.error("Falha ao enviar o e-mail de recuperação:", e));
    return { ok: `Se houver uma conta com ${d.email}, você vai receber um link para criar uma nova senha. Ele vale por 1 hora.` };
  });
}
export async function redefinir(_: Estado, fd: FormData): Promise<Estado> {
  const r = await executar(z.object({ token: z.string().min(1).max(200), senha: senhaNova }), fd, async (d) => {
    await abrirSessao(await contas.redefinirSenha(d.token, d.senha));
  });
  if (!r.erro) redirect("/painel");
  return r;
}
export async function trocarSenha(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  return executar(z.object({ senhaAtual: z.string().min(1, "Digite sua senha atual."), senha: senhaNova }), fd, async (d) => {
    await contas.trocarSenha(u.id, d.senhaAtual, d.senha, await tokenDaSessao());
    return { ok: "Senha alterada. Suas sessões em outros aparelhos foram encerradas." };
  });
}
export async function excluirConta(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  const r = await executar(z.object({ senha: z.string().min(1, "Digite sua senha para confirmar.") }), fd, (d) => contas.excluirConta(u.id, d.senha));
  if (!r.erro) { await fecharSessao(); redirect("/cadastro"); }
  return r;
}
