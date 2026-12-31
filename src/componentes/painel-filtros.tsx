"use client";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { excluirFiltro, salvarFiltro } from "@/app/acoes/estudo";
import { contarFiltros, paraUrl, type Filtros } from "@/lib/filtros";
import type { Opcoes } from "@/server/estudo/questoes";
import { CamposFiltro } from "./campos-filtro";
import { Aviso } from "./ui";

export type FiltroSalvo = { id: number; nome: string; filtros: Filtros };

export function PainelFiltros({ opcoes, inicial, salvos, incluirDesatualizadas }: { opcoes: Opcoes; inicial: Filtros; salvos: FiltroSalvo[]; incluirDesatualizadas: boolean }) {
  const [f, setF] = useState(inicial);
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();
  const mudou = paraUrl(f) !== paraUrl(inicial);

  const aplicar = () => iniciar(() => router.push(`/questoes${paraUrl(f)}`));
  const salvar = () => iniciar(async () => {
    const r = await salvarFiltro(nome ?? "", f);
    setErro(r.erro ?? null);
    if (r.erro === undefined) { setNome(null); router.push(`/questoes${paraUrl(f)}`); }
  });
  return (
    <section aria-label="Filtros" className="painel mb-6 p-5">
      <form onSubmit={(e) => { e.preventDefault(); aplicar(); }}>
        <div className="mb-4 flex gap-2">
          <input type="search" className="entrada" placeholder="Buscar no enunciado ou pelo código, como Q120" aria-label="Buscar questões" value={f.q ?? ""} onChange={(e) => setF({ ...f, q: e.target.value || undefined })} />
          <button className="botao botao-principal" disabled={pendente}>{pendente ? "Buscando…" : "Buscar"}</button>
        </div>
        <button type="button" className="botao botao-neutro w-full sm:hidden" aria-expanded={aberto} aria-controls="campos-filtro" onClick={() => setAberto(!aberto)}>{aberto ? "Ocultar filtros" : contarFiltros(f) ? `Filtros (${contarFiltros(f)})` : "Filtros"}</button>
        <div id="campos-filtro" className={aberto ? "max-sm:mt-4" : "max-sm:hidden"}>
        <CamposFiltro opcoes={opcoes} valor={f} aoMudar={setF} incluirDesatualizadas={incluirDesatualizadas} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-linha pt-4">
          <button className="botao botao-principal" disabled={pendente}>{mudou ? "Aplicar filtros" : "Filtrar questões"}</button>
          {contarFiltros(f) > 0 && <>
            <button type="button" className="botao botao-neutro" onClick={() => setNome(nome === null ? "" : null)}>Salvar filtro</button>
            <Link className="botao botao-neutro" href={`/simulados/novo${paraUrl(f, { modo: "personalizado" })}`}>Criar simulado com estes filtros</Link>
            <button type="button" className="botao botao-texto" onClick={() => { setF({}); iniciar(() => router.push("/questoes")); }}>Limpar</button>
          </>}
        </div>
      </form>
      {nome !== null && (
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
          <input autoFocus className="entrada max-w-xs" aria-label="Nome do filtro" placeholder="Nome, como Penal para Polícia Civil" maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
          <button className="botao botao-principal" disabled={pendente || !nome.trim()}>Salvar</button>
        </form>
      )}
      {erro && <div className="mt-3"><Aviso tom="errado">{erro}</Aviso></div>}
      {salvos.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Filtros salvos</span>
          {salvos.map((s) => (
            <span key={s.id} className="inline-flex items-center rounded-md border border-linha">
              <Link href={`/questoes${paraUrl(s.filtros)}`} className="py-1.5 pl-3 pr-1 text-sm font-medium hover:underline">{s.nome}</Link>
              <button type="button" className="p-2 text-tinta2 hover:text-errado" aria-label={`Excluir o filtro ${s.nome}`} onClick={() => iniciar(() => excluirFiltro(s.id))}><Trash2 size={14} /></button>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
