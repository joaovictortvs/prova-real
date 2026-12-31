"use client";
import { useState, useTransition } from "react";

/** Pede confirmação no próprio lugar antes de uma ação sem volta. */
export function BotaoExcluir({ acao, rotulo, pergunta, descricao }: { acao: () => Promise<void>; rotulo: string; pergunta: string; descricao: string }) {
  const [confirma, setConfirma] = useState(false);
  const [pendente, iniciar] = useTransition();
  if (!confirma) return <button className="botao botao-texto !min-h-9 text-sm !text-errado" aria-label={descricao} onClick={() => setConfirma(true)}>{rotulo}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{pergunta}</span>
      <button className="botao botao-perigo !min-h-9" disabled={pendente} onClick={() => iniciar(acao)}>{pendente ? "Excluindo…" : "Excluir"}</button>
      <button className="botao botao-neutro !min-h-9" onClick={() => setConfirma(false)}>Manter</button></span>
  );
}
