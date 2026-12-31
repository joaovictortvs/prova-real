import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cadastrar } from "@/app/acoes/contas";
import { FormConta } from "@/componentes/form-conta";
import { usuarioAtual } from "@/server/contas/sessao";

export const metadata: Metadata = { title: "Criar conta" };
export default async function Cadastro() {
  if (await usuarioAtual()) redirect("/painel");
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Crie sua conta</h1>
      <FormConta acao={cadastrar} botao="Criar conta" enviando="Criando conta…" campos={[
        { nome: "nome", rotulo: "Nome", auto: "name" }, { nome: "email", rotulo: "E-mail", tipo: "email", auto: "email" },
        { nome: "senha", rotulo: "Senha", tipo: "password", auto: "new-password", min: 8, dica: "Pelo menos 8 caracteres." }]} />
      <p className="mt-8 text-tinta2">Já tem conta? <Link href="/entrar" className="elo">Entrar</Link></p>
    </>
  );
}
