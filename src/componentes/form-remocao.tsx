"use client";
import { useActionState } from "react";
import { pedirRemocao } from "@/app/acoes/remocao";
import { Aviso, Campo } from "./ui";

export function FormRemocao({ questao }: { questao?: string }) {
  const [e, enviar, pendente] = useActionState(pedirRemocao, {});
  if (e.ok) return <Aviso tom="certo">{e.ok}</Aviso>;
  return (
    <form action={enviar} className="space-y-4" key={JSON.stringify(e.valores)}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome ou instituição"><input name="nome" required maxLength={200} defaultValue={e.valores?.nome} autoComplete="name" className="entrada" /></Campo>
        <Campo rotulo="E-mail para resposta"><input name="email" type="email" required defaultValue={e.valores?.email} autoComplete="email" className="entrada" /></Campo>
      </div>
      <Campo rotulo="Questões" dica="Códigos como Q120, ou o nome da prova."><input name="questoes" required maxLength={2000} defaultValue={e.valores?.questoes ?? questao} className="entrada" /></Campo>
      <Campo rotulo="Motivo" dica="Diga qual é o conteúdo e qual a sua relação com ele."><textarea name="motivo" required rows={4} maxLength={4000} defaultValue={e.valores?.motivo} className="entrada" /></Campo>
      {e.erro && <Aviso tom="errado">{e.erro}</Aviso>}
      <button className="botao botao-principal" disabled={pendente}>{pendente ? "Enviando…" : "Enviar pedido"}</button>
    </form>
  );
}
