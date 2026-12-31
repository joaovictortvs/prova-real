"use client";
import { useEffect, useRef, useState } from "react";
import { duracao, numero, porcento } from "@/lib/formato";
import type { Periodo, Ponto } from "@/server/estudo/estatisticas";

const PERIODOS: Record<Periodo, string> = { dia: "Dia", semana: "Semana", mes: "Mês" };
const MEDIDAS = { questoes: "Questões", aproveitamento: "Aproveitamento", tempo: "Tempo" } as const;
type Medida = keyof typeof MEDIDAS;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const ALTURA = 220, TOPO = 14, BASE = 26, ESQ = 40;

const curto = (iso: string, p: Periodo) => { const [a, m, d] = iso.split("-"); return p === "mes" ? `${MESES[Number(m) - 1]}/${a!.slice(2)}` : `${d}/${m}`; };
const longo = (iso: string, p: Periodo) => (p === "semana" ? `Semana de ${curto(iso, "dia")}` : p === "mes" ? curto(iso, p) : curto(iso, p));

/** Menor teto "redondo" divisível em 4 partes inteiras. */
function teto(max: number) {
  const base = Math.max(4, max), pot = 10 ** Math.floor(Math.log10(base / 4));
  return 4 * ([1, 2, 3, 5, 10].map((m) => m * pot).find((v) => v >= base / 4) ?? 10 * pot);
}

export function Evolucao({ series }: { series: Record<Periodo, Ponto[]> }) {
  const [periodo, setPeriodo] = useState<Periodo>("dia");
  const [medida, setMedida] = useState<Medida>("questoes");
  const [foco, setFoco] = useState<number | null>(null);
  const [largura, setLargura] = useState(640);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setLargura(Math.max(280, e!.contentRect.width)));
    if (caixa.current) o.observe(caixa.current);
    return () => o.disconnect();
  }, []);

  const pontos = series[periodo];
  const vazio = pontos.every((p) => p.acertos + p.erros + p.tempoSeg === 0);
  const passo = (largura - ESQ) / pontos.length;
  const x = (i: number) => ESQ + passo * (i + 0.5);
  const util = ALTURA - TOPO - BASE;
  const max = medida === "aproveitamento" ? 100 : teto(Math.max(...pontos.map((p) => (medida === "questoes" ? p.acertos + p.erros : p.tempoSeg / 60))));
  const y = (v: number) => TOPO + util * (1 - v / max);
  const col = Math.min(24, Math.max(3, passo * 0.62));
  const cada = Math.ceil(pontos.length / Math.max(2, Math.floor((largura - ESQ) / 58)));
  // Aproveitamento só existe em período com respostas; a linha liga os que existem.
  const taxas = pontos.flatMap((p, i) => (p.acertos + p.erros ? [{ i, v: (100 * p.acertos) / (p.acertos + p.erros) }] : []));
  const p = foco !== null ? pontos[foco] : undefined;

  const coluna = (cx: number, de: number, ate: number, cor: string, ponta: boolean) => {
    const topo = y(ate), h = y(de) - topo;
    if (h <= 0) return null;
    const r = ponta ? Math.min(4, h, col / 2) : 0;
    return <path d={`M${cx - col / 2} ${topo + h}V${topo + r}q0 ${-r} ${r} ${-r}h${col - 2 * r}q${r} 0 ${r} ${r}V${topo + h}z`} fill={cor} />;
  };
  const abas = <T extends string>(nome: string, o: Record<T, string>, v: T, mudar: (v: T) => void) => (
    <div role="group" aria-label={nome} className="inline-flex rounded-lg border border-linha p-0.5">
      {(Object.entries(o) as [T, string][]).map(([k, r]) => <button key={k} aria-pressed={k === v} onClick={() => { mudar(k); setFoco(null); }} className={`min-h-8 whitespace-nowrap rounded-md px-2 sm:px-2.5 text-sm font-semibold ${k === v ? "bg-caneta-fraca text-caneta" : "text-tinta2 hover:text-tinta"}`}>{r}</button>)}
    </div>
  );
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">{abas("Medida", MEDIDAS, medida, setMedida)}{abas("Período", PERIODOS, periodo, setPeriodo)}</div>
      {medida === "questoes" && <p className="mb-1 flex gap-4 text-sm text-tinta2"><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-acertos" />Acertos</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-erros" />Erros</span></p>}
      <div ref={caixa} className="relative">
        <svg width={largura} height={ALTURA} className="block max-w-full" role="img" aria-label={`${MEDIDAS[medida]} por ${PERIODOS[periodo].toLowerCase()}. Os valores estão na tabela abaixo do gráfico.`} onPointerLeave={() => setFoco(null)}
          onPointerMove={(e) => { const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - ESQ) / passo); setFoco(i >= 0 && i < pontos.length ? i : null); }}>
          {[0, 1, 2, 3, 4].map((k) => { const v = (max * k) / 4; return <g key={k}><line x1={ESQ} x2={largura} y1={y(v)} y2={y(v)} stroke="var(--linha)" /><text x={ESQ - 7} y={y(v) + 4} textAnchor="end" fontSize="11.5" fill="var(--tinta2)">{numero(v)}{medida === "aproveitamento" ? "%" : ""}</text></g>; })}
          {foco !== null && <rect x={x(foco) - passo / 2} y={TOPO} width={passo} height={util} fill="var(--tinta)" opacity="0.06" />}
          {medida === "aproveitamento" ? <>
            <polyline points={taxas.map((t) => `${x(t.i)},${y(t.v)}`).join(" ")} fill="none" stroke="var(--acertos)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {taxas.map((t) => <circle key={t.i} cx={x(t.i)} cy={y(t.v)} r={t.i === foco ? 6 : 4.5} fill="var(--acertos)" stroke="var(--papel)" strokeWidth="2" />)}
          </> : pontos.map((d, i) => <g key={d.inicio}>{medida === "tempo" ? coluna(x(i), 0, d.tempoSeg / 60, "var(--acertos)", true) : <>
            {coluna(x(i), 0, d.acertos, "var(--acertos)", !d.erros)}{coluna(x(i), d.acertos, d.acertos + d.erros, "var(--erros)", true)}
            {d.acertos > 0 && d.erros > 0 && <rect x={x(i) - col / 2} y={y(d.acertos) - 1} width={col} height="2" fill="var(--papel)" />}</>}</g>)}
          {pontos.map((d, i) => ((pontos.length - 1 - i) % cada === 0 ? <text key={d.inicio} x={Math.min(x(i), largura - 18)} y={ALTURA - 7} textAnchor="middle" fontSize="11.5" fill="var(--tinta2)">{curto(d.inicio, periodo)}</text> : null))}
          {vazio && <text x={(largura + ESQ) / 2} y={TOPO + util / 2} textAnchor="middle" fontSize="14" fill="var(--tinta2)">Sem respostas neste período</text>}
        </svg>
        {p && foco !== null && (
          <div className="painel pointer-events-none absolute top-0 z-10 w-44 px-3 py-2 text-sm shadow-lg" style={{ left: Math.min(Math.max(0, x(foco) + (x(foco) > largura / 2 ? -188 : 12)), Math.max(0, largura - 176)) }}>
            <strong>{longo(p.inicio, periodo)}</strong>
            {p.acertos + p.erros > 0 ? <><div>{p.acertos} acertos, {p.erros} erros</div><div>{porcento(p.acertos, p.acertos + p.erros)} de aproveitamento</div></> : <div className="text-tinta2">Sem respostas</div>}
            {p.tempoSeg > 0 && <div>{duracao(p.tempoSeg)} de estudo</div>}
          </div>
        )}
      </div>
      {medida === "tempo" && <p className="text-sm text-tinta2">Em minutos.</p>}
      <details className="mt-2 text-sm"><summary className="w-fit font-semibold text-caneta">Ver em tabela</summary>
        <div className="mt-2 max-h-64 overflow-auto"><table className="w-full text-right tabular-nums"><thead className="sticky top-0 bg-papel text-tinta2"><tr><th className="py-1 text-left font-semibold">Período</th><th className="font-semibold">Acertos</th><th className="font-semibold">Erros</th><th className="font-semibold">Aproveit.</th><th className="font-semibold">Tempo</th></tr></thead>
          <tbody>{[...pontos].reverse().map((d) => <tr key={d.inicio} className="border-t border-linha"><td className="py-1 text-left">{longo(d.inicio, periodo)}</td><td>{d.acertos}</td><td>{d.erros}</td><td>{porcento(d.acertos, d.acertos + d.erros)}</td><td>{duracao(d.tempoSeg)}</td></tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
