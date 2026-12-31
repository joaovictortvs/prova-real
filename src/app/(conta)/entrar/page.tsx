import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { entrar } from "@/app/acoes/contas";
import { FormConta } from "@/componentes/form-conta";
import { usuarioAtual } from "@/server/contas/sessao";

export const metadata: Metadata = { title: "Entrar" };
export default async function Entrar() {
  if (await usuarioAtual()) redirect("/painel");
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Entre para continuar estudando</h1>
      <FormConta acao={entrar} botao="Entrar" enviando="Entrando…" campos={[{ nome: "email", rotulo: "E-mail", tipo: "email", auto: "email" }, { nome: "senha", rotulo: "Senha", tipo: "password", auto: "current-password" }]}>
        <Link href="/recuperar" className="elo text-sm">Esqueci minha senha</Link>
      </FormConta>
      <p className="mt-8 text-tinta2">Ainda não tem conta? <Link href="/cadastro" className="elo">Criar conta</Link></p>
    </>
  );
}
