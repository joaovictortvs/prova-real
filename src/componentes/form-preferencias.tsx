"use client";
import { useActionState } from "react";
import { salvarPreferencias } from "@/app/acoes/preferencias";
import { CRONOMETROS } from "@/lib/rotulos";
import type { UsuarioAtual } from "@/server/contas/servico";
import { Aviso, Campo } from "./ui";

export function FormPreferencias({ nome, p }: { nome: string; p: UsuarioAtual["preferencias"] }) {
  const [estado, enviar, pendente] = useActionState(salvarPreferencias, {});
  return (
    // A chave remonta os campos com os valores salvos, já que o React limpa o formulário após a ação.
    <form action={enviar} key={JSON.stringify([nome, p])} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo rotulo="Nome"><input name="nome" required defaultValue={nome} autoComplete="name" className="entrada" /></Campo>
        <Campo rotulo="Concurso que você vai prestar" dica="Sugerido como nome dos simulados personalizados."><input name="concursoAlvo" maxLength={120} defaultValue={p.concursoAlvo ?? ""} placeholder="Exemplo: Polícia Civil de São Paulo" className="entrada" /></Campo>
        <Campo rotulo="Aparência"><select name="tema" defaultValue={p.tema} className="entrada"><option value="sistema">Igual ao aparelho</option><option value="claro">Clara</option><option value="escuro">Escura</option></select></Campo>
        <Campo rotulo="Meta diária de questões"><input name="metaDiaria" type="number" min={1} max={500} required defaultValue={p.metaDiaria} className="entrada" /></Campo>
        <Campo rotulo="Questões por página"><input name="questoesPorPagina" type="number" min={1} max={50} required defaultValue={p.questoesPorPagina} className="entrada" /></Campo>
        <Campo rotulo="Questões por simulado"><input name="questoesPorSimulado" type="number" min={1} max={200} required defaultValue={p.questoesPorSimulado} className="entrada" /></Campo>
        <Campo rotulo="Cronômetro nos simulados"><select name="cronometro" defaultValue={p.cronometro} className="entrada">{Object.entries(CRONOMETROS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></Campo>
      </div>
      <label className="flex items-start gap-2.5"><input type="checkbox" name="ocultarDesatualizadas" defaultChecked={p.ocultarDesatualizadas} className="mt-1 size-4 accent-caneta" /><span><span className="font-semibold">Ocultar questões desatualizadas</span><span className="block text-sm text-tinta2">São questões cuja lei mudou por completo, como as do Código de Processo Civil de 1973.</span></span></label>
      {estado.erro && <Aviso tom="errado">{estado.erro}</Aviso>}
      {estado.ok && <Aviso tom="certo">{estado.ok}</Aviso>}
      <button className="botao botao-principal" disabled={pendente}>{pendente ? "Salvando…" : "Salvar alterações"}</button>
    </form>
  );
}
