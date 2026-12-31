"use client";
import { useActionState, type ReactNode } from "react";
import type { Estado } from "@/app/acoes/contas";
import { Aviso } from "./ui";

export type CampoForm = { nome: string; rotulo: string; tipo?: string; auto?: string; dica?: string; min?: number };

/** Formulário simples ligado a uma server action, com erro e valores preservados. */
export function FormConta({ acao, campos, botao, enviando, ocultos = {}, perigo, children }: {
  acao: (e: Estado, fd: FormData) => Promise<Estado>; campos: CampoForm[]; botao: string; enviando: string; ocultos?: Record<string, string>; perigo?: boolean; children?: ReactNode;
}) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-4">
      {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {campos.map((c) => (
        <div key={c.nome}>
          <label className="mb-1 block text-sm font-semibold" htmlFor={`${botao}-${c.nome}`}>{c.rotulo}</label>
          <input id={`${botao}-${c.nome}`} name={c.nome} type={c.tipo ?? "text"} autoComplete={c.auto} required minLength={c.min} defaultValue={estado.valores?.[c.nome]} className="entrada" aria-describedby={c.dica ? `${botao}-${c.nome}-dica` : undefined} />
          {c.dica && <p id={`${botao}-${c.nome}-dica`} className="mt-1 text-sm text-tinta2">{c.dica}</p>}
        </div>
      ))}
      {estado.erro && <Aviso tom="errado">{estado.erro}</Aviso>}
      {estado.ok && <Aviso tom="certo">{estado.ok}</Aviso>}
      <div className="flex flex-wrap items-center gap-3">
        <button className={`botao ${perigo ? "botao-perigo" : "botao-principal"}`} disabled={pendente}>{pendente ? enviando : botao}</button>
        {children}
      </div>
    </form>
  );
}
