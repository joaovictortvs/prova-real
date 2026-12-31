import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { criarSessao, encerrarSessao, lerSessao } from "./servico";

const COOKIE = "sessao";
const seguro = () => (process.env.APP_URL ?? "").startsWith("https://");

export const usuarioAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? lerSessao(token) : null;
});
export async function exigirUsuario() {
  return (await usuarioAtual()) ?? redirect("/entrar");
}
/** Quem não é administrador recebe 404, e não uma confirmação de que a página existe. */
export async function exigirAdmin() {
  const u = await exigirUsuario();
  if (u.papel !== "admin") notFound();
  return u;
}
export async function abrirSessao(usuarioId: string) {
  const { token, expiraEm } = await criarSessao(usuarioId);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: seguro(), path: "/", expires: expiraEm });
}
export async function fecharSessao() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) await encerrarSessao(token);
  c.delete(COOKIE);
}
export const tokenDaSessao = async () => (await cookies()).get(COOKIE)?.value ?? "";
export async function ipDoCliente() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
}
