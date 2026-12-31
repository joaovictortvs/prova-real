import type { Metadata } from "next";
import Link from "next/link";
import { redefinir } from "@/app/acoes/contas";
import { FormConta } from "@/componentes/form-conta";

export const metadata: Metadata = { title: "Nova senha", referrer: "no-referrer" };
export default async function Redefinir({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Crie uma nova senha</h1>
      {typeof token === "string" && token
        ? <FormConta acao={redefinir} ocultos={{ token }} botao="Salvar nova senha" enviando="Salvando…" campos={[{ nome: "senha", rotulo: "Nova senha", tipo: "password", auto: "new-password", min: 8, dica: "Pelo menos 8 caracteres." }]} />
        : <p>O link está incompleto. <Link href="/recuperar" className="elo">Peça um novo link</Link>.</p>}
    </>
  );
}
