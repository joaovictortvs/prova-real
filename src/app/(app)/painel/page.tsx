import type { Metadata } from "next";
import Link from "next/link";
import { Prioridades } from "@/componentes/analise";
import { BarrasDesempenho } from "@/componentes/barras";
import { Evolucao } from "@/componentes/evolucao";
import { Cabecalho, Secao } from "@/componentes/ui";
import { paraUrl } from "@/lib/filtros";
import { duracao, numero, plural, porcento } from "@/lib/formato";
import { exigirUsuario } from "@/server/contas/sessao";
import { analisar, desempenhoPor, evolucao, resumo } from "@/server/estudo/estatisticas";
import { bancoDeRevisao } from "@/server/estudo/revisao";
import { emAndamento } from "@/server/estudo/simulados";

export const metadata: Metadata = { title: "Painel" };
export default async function Painel() {
  const u = await exigirUsuario();
  const [r, dia, semana, mes, disciplinas, analise, revisao, [aberto]] = await Promise.all([
    resumo(u.id), evolucao(u.id, "dia"), evolucao(u.id, "semana"), evolucao(u.id, "mes"), desempenhoPor(u.id, "disciplina"), analisar(u.id), bancoDeRevisao(u.id), emAndamento(u.id),
  ]);
  const vencidas = revisao.filter((x) => x.vencida);
  const meta = u.preferencias.metaDiaria;
  const numeros: [string, string][] = [["Questões resolvidas", numero(r.total)], ["Acertos", numero(r.acertos)], ["Erros", numero(r.erros)], ["Aproveitamento", porcento(r.acertos, r.acertos + r.erros)], ["Tempo de estudo", duracao(r.tempo)]];
  return (
    <>
      <Cabecalho titulo={`Olá, ${u.nome.split(" ")[0]}`} texto={r.total ? undefined : "Comece resolvendo algumas questões. O painel passa a mostrar sua evolução já na primeira resposta."}>
        <Link className="botao botao-neutro" href="/simulados/novo">Novo simulado</Link><Link className="botao botao-principal" href="/questoes">Resolver questões</Link>
      </Cabecalho>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="rounded-[10px] border border-cartao bg-cartao-fundo p-5">
          <h2 className="font-bold">Meta de hoje</h2>
          <p className="mt-0.5 text-sm text-tinta2">{r.hoje >= meta ? `Meta cumprida, com ${plural(r.hoje, "questão resolvida", "questões resolvidas")}.` : `${r.hoje} de ${plural(meta, "questão", "questões")}.`} {r.sequencia > 1 ? `Você estudou ${r.sequencia} dias seguidos.` : ""}</p>
          {meta <= 60 ? <div className="mt-4 flex flex-wrap gap-1.5" role="img" aria-label={`${Math.min(r.hoje, meta)} de ${meta} questões`}>{Array.from({ length: meta }, (_, i) => <span key={i} className="bolha !size-6 !text-[0.6875rem] !font-medium" data-estado={i < r.hoje ? "marcada" : undefined}>{i + 1}</span>)}</div>
            : <progress className="mt-4 h-3 w-full accent-caneta" value={Math.min(r.hoje, meta)} max={meta} aria-label="Progresso da meta" />}
        </section>
        <section className="painel flex flex-col p-5">
          <h2 className="font-bold">Revisão</h2>
          <p className="mb-4 mt-0.5 text-sm text-tinta2">{vencidas.length ? `${plural(vencidas.length, "assunto está", "assuntos estão")} no dia de revisar, começando por ${vencidas[0]!.subassunto ?? vencidas[0]!.assunto}.` : revisao.length ? `Nada para revisar hoje. Você tem ${plural(revisao.length, "assunto", "assuntos")} no banco de revisão.` : "Os assuntos das questões que você errar aparecem aqui."}</p>
          <div className="mt-auto flex flex-wrap gap-2">
            {revisao.length > 0 && <Link className={`botao ${vencidas.length ? "botao-principal" : "botao-neutro"}`} href="/simulados/novo?modo=revisao">Simulado de Revisão</Link>}
            <Link className="botao botao-neutro" href="/revisao">Meu Banco de Revisão</Link>
          </div>
          {aberto && <p className="mt-4 border-t border-linha pt-3 text-sm">Simulado em andamento: <Link className="elo" href={`/simulados/${aberto.id}`}>{aberto.titulo}</Link></p>}
        </section>
      </div>
      <dl className="painel my-5 grid grid-cols-2 gap-x-4 gap-y-5 p-5 sm:grid-cols-3 lg:grid-cols-5">
        {numeros.map(([k, v]) => <div key={k}><dt className="text-sm text-tinta2">{k}</dt><dd className="text-2xl font-bold tracking-tight">{v}</dd></div>)}
      </dl>
      <Secao titulo="Evolução" className="mb-5"><Evolucao series={{ dia, semana, mes }} /></Secao>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Secao titulo="O que estudar primeiro" texto="Assuntos em que você mais erra, considerando também quantas questões eles têm."><Prioridades analise={analise} /></Secao>
        <Secao titulo="Aproveitamento por disciplina" acao={<Link className="elo text-sm" href="/desempenho">Ver tudo</Link>}><BarrasDesempenho grupos={disciplinas} limite={8} href={(g) => `/questoes${paraUrl({ disciplina: [g.id] })}`} /></Secao>
      </div>
    </>
  );
}
