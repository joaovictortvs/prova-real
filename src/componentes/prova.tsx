"use client";
import { Flag } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { finalizarSimulado, salvarItem } from "@/app/acoes/estudo";
import { plural, relogio } from "@/lib/formato";
import type { Questao } from "@/server/estudo/questoes";
import { Corpo, Origem } from "./questao";
import { useTempoDeEstudo } from "./tempo";
import { Aviso } from "./ui";

type Item = { questaoId: number; letra: string | null; marcada: boolean };

export function Prova({ id, titulo, questoes, itens: iniciais, cronometro, decorridoSeg, limiteSeg }: {
  id: string; titulo: string; questoes: Questao[]; itens: Item[]; cronometro: "nenhum" | "progressivo" | "regressivo"; decorridoSeg: number; limiteSeg: number | null;
}) {
  const [itens, setItens] = useState(iniciais);
  const [atual, setAtual] = useState(() => Math.max(0, iniciais.findIndex((i) => !i.letra)));
  const [erro, setErro] = useState<string | null>(null);
  const [finalizando, iniciar] = useTransition();
  const [salvando, setSalvando] = useState(0);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const dialogo = useRef<HTMLDialogElement>(null);
  const topo = useRef<HTMLDivElement>(null);
  const colher = useTempoDeEstudo();
  const router = useRouter();

  const q = questoes[atual]!, item = itens[atual]!;
  const respondidas = itens.filter((i) => i.letra).length;
  const emBranco = itens.length - respondidas;
  const marcadas = itens.filter((i) => i.marcada).length;

  /** As gravações vão em ordem; uma falha avisa e desfaz a marcação na tela. */
  const gravar = useCallback((questaoId: number, d: { letra?: string | null; marcada?: boolean }, desfazer?: () => void) => {
    const tempoSeg = colher();
    setSalvando((n) => n + 1);
    fila.current = fila.current.then(() => salvarItem(id, questaoId, { ...d, tempoSeg })).then((r) => {
      if (r.erro !== undefined) { setErro(r.erro); desfazer?.(); } else setErro(null);
    }).catch(() => { setErro("Não foi possível salvar. Verifique a conexão e marque de novo."); desfazer?.(); }).finally(() => setSalvando((n) => n - 1));
  }, [colher, id]);

  const mudar = (d: Partial<Item>) => {
    const antes = item;
    const trocar = (novo: Partial<Item>) => setItens((l) => l.map((i) => (i.questaoId === antes.questaoId ? { ...i, ...novo } : i)));
    trocar(d);
    gravar(antes.questaoId, d, () => trocar(antes));
  };
  const ir = (n: number) => {
    if (n < 0 || n >= itens.length || n === atual) return;
    gravar(item.questaoId, {});
    setAtual(n);
    topo.current?.scrollIntoView({ block: "start" });
  };
  const finalizar = useCallback(() => iniciar(async () => {
    gravar(item.questaoId, {});
    await fila.current;
    try {
      const r = await finalizarSimulado(id);
      if (r.erro === undefined) { iniciar(() => router.replace(`/simulados/${id}/resultado`)); return; }
      setErro(r.erro);
    } catch { setErro("Não foi possível finalizar. Verifique a conexão e tente de novo."); }
    dialogo.current?.close();
  }), [gravar, id, item.questaoId, router]);

  return (
    <div ref={topo} className="scroll-mt-20">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div><h1 className="text-xl font-bold tracking-tight">{titulo}</h1>
          <p className="text-sm text-tinta2" aria-live="polite">{respondidas} de {itens.length} respondidas{salvando ? ", salvando…" : ""}</p></div>
        <div className="flex items-center gap-4">
          {cronometro !== "nenhum" && <Relogio regressivo={cronometro === "regressivo"} decorrido={decorridoSeg} limite={limiteSeg} aoAcabar={finalizar} />}
          <button className="botao botao-principal" onClick={() => dialogo.current?.showModal()} disabled={finalizando}>{finalizando ? "Corrigindo…" : "Finalizar"}</button>
        </div>
      </header>
      {erro && <div className="mb-4"><Aviso tom="errado">{erro}</Aviso></div>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_15.5rem]">
        <article className="painel p-5 sm:p-6">
          <Origem q={q} posicao={`Questão ${atual + 1}`} />
          <Corpo key={q.id} q={q} escolha={item.letra} aoEscolher={(l) => mudar({ letra: l })} travada={finalizando} />
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-linha pt-4">
            <button className="botao botao-neutro" onClick={() => ir(atual - 1)} disabled={atual === 0}>Anterior</button>
            <button className="botao botao-principal" onClick={() => ir(atual + 1)} disabled={atual === itens.length - 1}>Próxima</button>
            <button className={`botao ${item.marcada ? "bg-aviso-fundo text-aviso" : "botao-neutro"} sm:ml-auto`} aria-pressed={item.marcada} onClick={() => mudar({ marcada: !item.marcada })}><Flag size={16} aria-hidden />{item.marcada ? "Marcada para conferir" : "Conferir depois"}</button>
            {item.letra && <button className="botao botao-texto" onClick={() => mudar({ letra: null })}>Apagar resposta</button>}
          </div>
        </article>
        <nav aria-label="Cartão-resposta" className="rounded-[10px] border border-cartao bg-cartao-fundo p-4 lg:sticky lg:top-6">
          <h2 className="mb-3 font-bold">Cartão-resposta</h2>
          <ol className="grid max-h-[60dvh] grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-y-2.5 overflow-y-auto p-1">
            {itens.map((i, n) => (
              <li key={i.questaoId} className="text-center">
                <button onClick={() => ir(n)} aria-current={n === atual ? "step" : undefined} aria-label={`Questão ${n + 1}, ${i.letra ? `resposta ${i.letra}` : "em branco"}${i.marcada ? ", marcada para conferir" : ""}`}
                  className={`relative inline-flex flex-col items-center rounded-md px-1.5 py-1 ${n === atual ? "bg-papel ring-2 ring-caneta" : ""}`}>
                  <span className="text-xs font-semibold tabular-nums text-tinta2">{n + 1}</span>
                  <span className="bolha" data-estado={i.letra ? "marcada" : undefined}>{i.letra}</span>
                  {i.marcada && <Flag size={13} className="absolute -right-1 -top-0.5 fill-aviso text-aviso" aria-hidden />}
                </button>
              </li>
            ))}
          </ol>
          {marcadas > 0 && <p className="mt-3 text-sm text-tinta2">{plural(marcadas, "marcada", "marcadas")} para conferir.</p>}
        </nav>
      </div>
      <dialog ref={dialogo} className="painel m-auto w-[min(26rem,calc(100vw-2rem))] p-6 text-tinta backdrop:bg-black/50" aria-labelledby="fim">
        <h2 id="fim" className="text-lg font-bold">Finalizar o simulado?</h2>
        <p className="mt-2 text-tinta2">{emBranco ? `${plural(emBranco, "questão está em branco", "questões estão em branco")}. ` : "Você respondeu todas as questões. "}{marcadas ? `${plural(marcadas, "questão está marcada", "questões estão marcadas")} para conferir. ` : ""}Depois de finalizar, não dá para mudar as respostas.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="botao botao-neutro" onClick={() => dialogo.current?.close()}>Continuar respondendo</button>
          <button className="botao botao-principal" onClick={finalizar} disabled={finalizando}>{finalizando ? "Corrigindo…" : "Finalizar"}</button>
        </div>
      </dialog>
    </div>
  );
}

function Relogio({ regressivo, decorrido, limite, aoAcabar }: { regressivo: boolean; decorrido: number; limite: number | null; aoAcabar: () => void }) {
  const [seg, setSeg] = useState(decorrido);
  const acabou = useRef(false);
  useEffect(() => {
    // Baseado no relógio, não em contagem de ticks: abas em segundo plano atrasam timers.
    const inicio = Date.now() - decorrido * 1000;
    const t = setInterval(() => setSeg((Date.now() - inicio) / 1000), 500);
    return () => clearInterval(t);
  }, [decorrido]);
  const resta = limite !== null ? limite - seg : 0;
  useEffect(() => { if (regressivo && resta <= 0 && !acabou.current) { acabou.current = true; aoAcabar(); } }, [regressivo, resta, aoAcabar]);
  const pouco = regressivo && resta < 300;
  return <span role="timer" aria-label={regressivo ? "Tempo restante" : "Tempo gasto"} className={`text-xl font-bold tabular-nums ${pouco ? "text-errado" : ""}`}>{relogio(regressivo ? resta : seg)}</span>;
}
