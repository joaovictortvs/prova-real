"use client";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Opcao } from "@/server/estudo/questoes";

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const VISIVEIS = 200;

/** Seleção múltipla com busca. Mostra quantas questões cada opção tem no banco. */
export function Multi({ rotulo, opcoes, valor, aoMudar, vazio = "Todos" }: { rotulo: string; opcoes: Opcao[]; valor: string[]; aoMudar: (v: string[]) => void; vazio?: string }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: Event) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("focusin", fora);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("focusin", fora); };
  }, [aberto]);

  const escolhidas = opcoes.filter((o) => valor.includes(o.valor));
  const filtradas = opcoes.filter((o) => normal(o.rotulo).includes(normal(busca)));
  const resumo = escolhidas.length === 0 ? vazio : escolhidas.length === 1 ? escolhidas[0]!.rotulo : `${escolhidas.length} selecionados`;
  return (
    <div ref={raiz} className="relative min-w-0" onKeyDown={(e) => { if (e.key === "Escape" && aberto) { e.stopPropagation(); setAberto(false); botao.current?.focus(); } }}>
      <span id={`${id}r`} className="mb-1 block text-sm font-semibold">{rotulo}</span>
      <button ref={botao} type="button" id={`${id}b`} aria-labelledby={`${id}r ${id}b`} aria-expanded={aberto} aria-controls={`${id}p`} onClick={() => { setAberto(!aberto); setBusca(""); }}
        className={`entrada flex items-center justify-between gap-2 text-left ${escolhidas.length ? "!border-caneta font-semibold" : ""}`}>
        <span className="truncate">{resumo}</span><ChevronDown size={16} className="shrink-0 text-tinta2" aria-hidden />
      </button>
      {aberto && (
        <div id={`${id}p`} className="painel absolute z-20 mt-1 w-full min-w-64 max-w-[calc(100vw-2rem)] p-2 shadow-xl">
          {opcoes.length > 8 && <input autoFocus className="entrada mb-2" placeholder="Buscar" aria-label={`Buscar em ${rotulo}`} value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />}
          <ul className="max-h-64 overflow-y-auto" role="group" aria-labelledby={`${id}r`}>
            {filtradas.slice(0, VISIVEIS).map((o) => (
              <li key={o.valor}>
                <label className="flex items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-fundo">
                  <input type="checkbox" className="mt-1 size-4 shrink-0 accent-caneta" checked={valor.includes(o.valor)} onChange={(e) => aoMudar(e.target.checked ? [...valor, o.valor] : valor.filter((v) => v !== o.valor))} />
                  <span className={`min-w-0 flex-1 ${o.n ? "" : "text-tinta2"}`}>{o.rotulo}</span>
                  <span className="shrink-0 text-sm tabular-nums text-tinta2">{o.n.toLocaleString("pt-BR")}</span>
                </label>
              </li>
            ))}
            {!filtradas.length && <li className="px-2 py-3 text-sm text-tinta2">{busca ? "Nada encontrado com esse nome." : "Nenhuma opção cadastrada ainda."}</li>}
            {filtradas.length > VISIVEIS && <li className="px-2 py-2 text-sm text-tinta2">Digite na busca para ver as outras {filtradas.length - VISIVEIS}.</li>}
          </ul>
          {valor.length > 0 && <button type="button" className="botao botao-texto mt-1 !min-h-8 text-sm" onClick={() => aoMudar([])}>Limpar seleção</button>}
        </div>
      )}
    </div>
  );
}
