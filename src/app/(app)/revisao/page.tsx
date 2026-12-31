import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho, Secao, Selo, Vazio } from "@/componentes/ui";
import { paraUrl } from "@/lib/filtros";
import { plural, porcento, relativo } from "@/lib/formato";
import { NIVEIS, type Nivel } from "@/lib/revisao";
import { exigirUsuario } from "@/server/contas/sessao";
import { bancoDeRevisao, type ItemRevisao } from "@/server/estudo/revisao";

export const metadata: Metadata = { title: "Meu Banco de Revisão" };
const ORDENS = {
  prioridade: ["Prioridade", (a: ItemRevisao, b: ItemRevisao) => b.prioridade - a.prioridade],
  erros: ["Mais erros", (a: ItemRevisao, b: ItemRevisao) => b.erros - a.erros],
  acertos: ["Menor % de acertos", (a: ItemRevisao, b: ItemRevisao) => a.acertos / (a.acertos + a.erros || 1) - b.acertos / (b.acertos + b.erros || 1)],
  data: ["Erro mais recente", (a: ItemRevisao, b: ItemRevisao) => +b.ultimoErroEm - +a.ultimoErroEm],
  dificuldade: ["Dificuldade", (a: ItemRevisao, b: ItemRevisao) => a.dominio - b.dominio],
  assunto: ["Assunto, de A a Z", (a: ItemRevisao, b: ItemRevisao) => a.assunto.localeCompare(b.assunto, "pt-BR")],
} as const;
const TOM: Record<Nivel, "errado" | "aviso" | "caneta" | "certo"> = { critico: "errado", atencao: "aviso", evoluindo: "caneta", dominado: "certo" };

export default async function Revisao({ searchParams }: { searchParams: Promise<{ ordem?: string; disciplina?: string }> }) {
  const u = await exigirUsuario();
  const p = await searchParams;
  const todos = await bancoDeRevisao(u.id);
  if (!todos.length) return <><Cabecalho titulo="Meu Banco de Revisão" /><Vazio titulo="Nenhum assunto para revisar" acao={{ href: "/questoes", rotulo: "Resolver questões" }}>Quando você erra uma questão, o conteúdo dela entra aqui com a data ideal para revisar.</Vazio></>;
  const ordem = p.ordem && p.ordem in ORDENS ? (p.ordem as keyof typeof ORDENS) : "prioridade";
  const disciplinas = [...new Map(todos.map((t) => [t.disciplinaId, t.disciplina]))].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const itens = todos.filter((t) => !p.disciplina || String(t.disciplinaId) === p.disciplina).sort(ORDENS[ordem][1]);
  const vencidos = todos.filter((t) => t.vencida).length;
  const grupos = [...Map.groupBy(itens, (i) => i.disciplina)];
  return (
    <>
      <Cabecalho titulo="Meu Banco de Revisão" texto={<>{plural(todos.length, "assunto", "assuntos")} em que você já errou. {vencidos ? `${plural(vencidos, "está", "estão")} no dia de revisar.` : "Nenhum precisa de revisão hoje."}</>}>
        <Link className="botao botao-principal" href={`/simulados/novo?modo=revisao${p.disciplina ? `&disciplina=${encodeURIComponent(p.disciplina)}` : ""}`}>Criar Simulado de Revisão</Link>
      </Cabecalho>
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <label className="block min-w-48"><span className="mb-1 block text-sm font-semibold">Disciplina</span><select name="disciplina" defaultValue={p.disciplina ?? ""} className="entrada"><option value="">Todas</option>{disciplinas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <label className="block min-w-48"><span className="mb-1 block text-sm font-semibold">Ordenar por</span><select name="ordem" defaultValue={ordem} className="entrada">{Object.entries(ORDENS).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}</select></label>
        <button className="botao botao-neutro">Aplicar</button>
      </form>
      <div className="space-y-5">
        {grupos.map(([disciplina, l]) => (
          <Secao key={disciplina} titulo={disciplina} texto={plural(l.length, "assunto", "assuntos")}>
            <ul className="divide-y divide-linha">
              {l.map((i) => (
                <li key={i.assuntoId} className="grid items-center gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <div>
                    <p className="font-bold leading-snug">{i.subassunto ? `${i.assunto} › ${i.subassunto}` : i.assunto}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-tinta2"><Selo tom={TOM[i.nivel]}>{NIVEIS[i.nivel]}</Selo><span>Último erro {relativo(i.ultimoErroEm)}</span><span className={i.vencida ? "font-semibold text-tinta" : ""}>{i.vencida ? "Revisar hoje" : `Revisar ${relativo(i.proximaEm)}`}</span></p>
                  </div>
                  <dl className="flex gap-6 text-sm">
                    <div><dt className="text-tinta2">Erros</dt><dd className="text-base font-bold tabular-nums">{i.erros}</dd></div>
                    <div><dt className="text-tinta2">Acertos</dt><dd className="text-base font-bold tabular-nums">{porcento(i.acertos, i.acertos + i.erros)}</dd></div>
                    <div title="De 0 a 100: falta de domínio, atraso da revisão e erros recentes"><dt className="text-tinta2">Prioridade</dt><dd className="text-base font-bold tabular-nums">{i.prioridade}</dd></div>
                  </dl>
                  <div className="flex gap-2"><Link className="botao botao-neutro" href={`/questoes${paraUrl({ assunto: [i.assuntoId], situacao: "nao_resolvidas" })}`} aria-label={`Praticar ${i.assunto}`}>Praticar</Link><Link className="botao botao-texto" href={`/questoes${paraUrl({ assunto: [i.assuntoId], situacao: "errei", desatualizadas: "sim" })}`}>Ver erros</Link></div>
                </li>
              ))}
            </ul>
          </Secao>
        ))}
      </div>
      <details className="mt-6 text-sm text-tinta2"><summary className="w-fit font-semibold text-caneta">Como a prioridade e a data de revisão são calculadas</summary>
        <p className="mt-2 max-w-[75ch]">Um erro marca a revisão para o dia seguinte. Cada acerto no dia previsto, ou depois, aumenta o intervalo: 3 dias, cerca de uma semana, cerca de 2 semanas e assim por diante, até 120 dias. A prioridade soma a falta de domínio (60%), o atraso da revisão (25%) e quão recente foi o último erro (15%). Por isso ela cai aos poucos conforme você acerta.</p></details>
    </>
  );
}
