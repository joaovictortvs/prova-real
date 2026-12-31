import type { Metadata } from "next";
import Link from "next/link";
import { recuperar } from "@/app/acoes/contas";
import { FormConta } from "@/componentes/form-conta";

export const metadata: Metadata = { title: "Recuperar acesso" };
export default function Recuperar() {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Recupere seu acesso</h1>
      <p className="mb-6 mt-1 text-tinta2">Enviaremos um link para você criar uma nova senha.</p>
      <FormConta acao={recuperar} botao="Enviar link" enviando="Enviando…" campos={[{ nome: "email", rotulo: "E-mail da conta", tipo: "email", auto: "email" }]}>
        <Link href="/entrar" className="elo text-sm">Voltar para entrar</Link>
      </FormConta>
    </>
  );
}
