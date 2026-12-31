import type { Metadata } from "next";
import Link from "next/link";
import { Prioridades } from "@/componentes/analise";
import { BarrasDesempenho } from "@/componentes/barras";
import { Evolucao } from "@/componentes/evolucao";
import { Cabecalho, Secao, Vazio } from "@/componentes/ui";
import { paraUrl } from "@/lib/filtros";
import { data, porcento } from "@/lib/formato";
import { SEM_ASSUNTO } from "@/lib/rotulos";
import { exigirUsuario } from "@/server/contas/sessao";
import { analisar, desempenhoPor, evolucao, MINIMO_DOMINIO, resumo } from "@/server/estudo/estatisticas";
import { listarSimulados } from "@/server/estudo/simulados";

export const metadata: Metadata = { title: "Desempenho" };
export default async function Desempenho() {
  const u = await exigirUsuario();
  const r = await resumo(u.id);
  if (!r.total) return <><Cabecalho titulo="Desempenho" /><Vazio titulo="Sua análise começa na primeira resposta" acao={{ href: "/questoes", rotulo: "Resolver questões" }}>Aqui você verá o aproveitamento por disciplina, assunto, banca e concurso.</Vazio></>;
  const [dia, semana, mes, disciplina, assunto, banca, concurso, analise, simulados] = await Promise.all([
    evolucao(u.id, "dia"), evolucao(u.id, "semana"), evolucao(u.id, "mes"), desempenhoPor(u.id, "disciplina"), desempenhoPor(u.id, "assunto"), desempenhoPor(u.id, "banca"), desempenhoPor(u.id, "concurso"), analisar(u.id), listarSimulados(u.id, 20),
  ]);
  const maisErros = assunto.filter((a) => a.total > a.acertos && a.nome !== SEM_ASSUNTO).sort((a, b) => (b.total - b.acertos) - (a.total - a.acertos)).slice(0, 10);
  const feitos = simulados.filter((s) => s.finalizadoEm);
  return (
    <>
      <Cabecalho titulo="Desempenho" texto={`${porcento(r.acertos, r.acertos + r.erros)} de aproveitamento geral, com ${r.acertos} acertos e ${r.erros} erros.`}><Link className="botao botao-neutro" href="/historico">Ver respostas uma a uma</Link></Cabecalho>
      <div className="space-y-5">
        <Secao titulo="Prioridades de estudo" texto="Ordem calculada pela taxa de erro, pelo número de respostas e por quantas questões do assunto existem no banco."><Prioridades analise={analise} /></Secao>
        <Secao titulo="Evolução"><Evolucao series={{ dia, semana, mes }} /></Secao>
        <div className="gap-5 lg:columns-2 [&>section]:mb-5 [&>section]:break-inside-avoid">
          <Secao titulo="Por disciplina"><BarrasDesempenho grupos={disciplina} limite={6} href={(g) => `/questoes${paraUrl({ disciplina: [g.id] })}`} /></Secao>
          <Secao titulo="Por assunto" texto="Do mais ao menos respondido."><BarrasDesempenho grupos={assunto} limite={6} href={(g) => `/questoes${paraUrl({ assunto: [g.id] })}`} /></Secao>
          <Secao titulo="Por banca"><BarrasDesempenho grupos={banca} limite={6} href={(g) => `/questoes${paraUrl({ banca: [g.id] })}`} /></Secao>
          <Secao titulo="Por concurso"><BarrasDesempenho grupos={concurso} limite={6} href={(g) => `/questoes${paraUrl({ concurso: [g.id] })}`} /></Secao>
          <Secao titulo="Assuntos com mais erros">
            {maisErros.length ? <ul className="divide-y divide-linha text-sm">{maisErros.map((g) => <li key={g.id} className="flex justify-between gap-4 py-2"><span><Link className="font-medium hover:underline" href={`/questoes${paraUrl({ assunto: [g.id], situacao: "errei" })}`}>{g.nome}</Link><span className="block text-tinta2">{g.detalhe}</span></span><strong className="shrink-0 tabular-nums">{g.total - g.acertos} {g.total - g.acertos === 1 ? "erro" : "erros"}</strong></li>)}</ul> : <p className="text-tinta2">Nenhum erro até agora.</p>}
          </Secao>
          <Secao titulo="Assuntos dominados" texto={`Pelo menos ${MINIMO_DOMINIO} respostas e 80% de acertos.`}>
            {analise.dominados.length ? <BarrasDesempenho grupos={analise.dominados} limite={6} /> : <p className="text-tinta2">Nenhum assunto chegou lá ainda.</p>}
          </Secao>
        </div>
        <Secao titulo="Histórico de simulados" acao={<Link className="elo text-sm" href="/simulados">Todos os simulados</Link>}>
          {feitos.length ? <table className="w-full text-sm"><thead><tr className="text-left text-tinta2"><th className="pb-2 font-semibold">Simulado</th><th className="pb-2 font-semibold">Data</th><th className="pb-2 text-right font-semibold">Resultado</th></tr></thead>
            <tbody>{feitos.map((s) => <tr key={s.id} className="border-t border-linha"><td className="py-2 pr-3"><Link className="font-medium hover:underline" href={`/simulados/${s.id}/resultado`}>{s.titulo}</Link></td><td className="py-2 pr-3 tabular-nums">{data(s.finalizadoEm!)}</td><td className="py-2 text-right tabular-nums"><strong>{porcento(s.acertos, s.total)}</strong> <span className="text-tinta2">({s.acertos} de {s.total})</span></td></tr>)}</tbody></table>
            : <p className="text-tinta2">Você ainda não finalizou nenhum simulado.</p>}
        </Secao>
      </div>
    </>
  );
}
