import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { BarrasDesempenho } from "@/componentes/barras";
import { Corpo, Explicacao, Origem } from "@/componentes/questao";
import { Cabecalho, Secao, Selo } from "@/componentes/ui";
import { dataHora, duracao, plural, porcento } from "@/lib/formato";
import { TIPOS_SIMULADO } from "@/lib/rotulos";
import { exigirUsuario } from "@/server/contas/sessao";
import { gabaritos, questoesPorId } from "@/server/estudo/questoes";
import { obterSimulado } from "@/server/estudo/simulados";

export const metadata: Metadata = { title: "Resultado do simulado" };
export default async function Resultado({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ver?: string }> }) {
  const u = await exigirUsuario();
  const [{ id }, { ver }] = [await params, await searchParams];
  const s = z.uuid().safeParse(id).success ? await obterSimulado(u.id, id) : null;
  if (!s) notFound();
  if (!s.finalizadoEm) redirect(`/simulados/${id}`);
  const ids = s.itens.map((i) => i.questaoId);
  const [questoes, gab] = await Promise.all([questoesPorId(ids, u.id), gabaritos(ids)]);
  const linhas = s.itens.map((i, n) => {
    const q = questoes[n]!, g = gab.get(i.questaoId)!;
    const estado = !g.gabarito ? "anulada" : !i.letra ? "branco" : i.letra === g.gabarito ? "certa" : "errada";
    return { ...i, q, g, estado } as const;
  });
  const n = (e: string) => linhas.filter((l) => l.estado === e).length;
  const validas = linhas.length - n("anulada");
  const grupos = [...Map.groupBy(linhas.filter((l) => l.estado !== "anulada"), (l) => l.q.disciplina)].map(([nome, l]) => ({ id: l[0]!.q.disciplinaId, nome, detalhe: null, total: l.length, acertos: l.filter((x) => x.estado === "certa").length }));
  const visiveis = ver === "erros" ? linhas.filter((l) => l.estado === "errada" || l.estado === "branco") : ver === "marcadas" ? linhas.filter((l) => l.marcada) : linhas;
  const abas = [["", `Todas (${linhas.length})`], ["erros", `Erradas e em branco (${n("errada") + n("branco")})`], ["marcadas", `Marcadas (${linhas.filter((l) => l.marcada).length})`]] as const;
  return (
    <>
      <Cabecalho titulo={s.titulo} texto={`${TIPOS_SIMULADO[s.tipo]}, finalizado em ${dataHora(s.finalizadoEm)}.`}>
        <Link className="botao botao-neutro" href="/simulados">Meus simulados</Link>
        <Link className="botao botao-principal" href={n("errada") ? "/simulados/novo?modo=revisao" : "/simulados/novo"}>{n("errada") ? "Criar simulado de revisão" : "Novo simulado"}</Link>
      </Cabecalho>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Secao titulo="Seu resultado">
          <p className="text-5xl font-bold tracking-tight">{porcento(n("certa"), validas)}</p>
          <p className="mt-1 text-tinta2">{plural(n("certa"), "acerto", "acertos")} em {plural(validas, "questão", "questões")}.</p>
          <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-linha pt-4 text-sm">
            <div><dt className="text-tinta2">Erros</dt><dd className="text-lg font-bold">{n("errada")}</dd></div>
            <div><dt className="text-tinta2">Em branco</dt><dd className="text-lg font-bold">{n("branco")}</dd></div>
            <div><dt className="text-tinta2">Tempo respondendo</dt><dd className="text-lg font-bold">{duracao(s.itens.reduce((t, i) => t + i.tempoSeg, 0))}</dd></div>
          </dl>
          {n("anulada") > 0 && <p className="mt-3 text-sm text-tinta2">{plural(n("anulada"), "questão anulada não entrou", "questões anuladas não entraram")} na conta.</p>}
        </Secao>
        <Secao titulo="Por disciplina"><BarrasDesempenho grupos={grupos} /></Secao>
      </div>
      <nav aria-label="Cartão-resposta corrigido" className="my-5 rounded-[10px] border border-cartao bg-cartao-fundo p-4">
        <h2 className="mb-3 font-bold">Cartão-resposta corrigido</h2>
        <ol className="flex flex-wrap gap-x-3 gap-y-2.5">
          {linhas.map((l) => <li key={l.questaoId}><a href={`${ver ? "?" : ""}#q${l.ordem}`} className="inline-flex flex-col items-center" aria-label={`Questão ${l.ordem}: ${{ certa: "certa", errada: "errada", branco: "em branco", anulada: "anulada" }[l.estado]}`}>
            <span className="text-xs font-semibold tabular-nums text-tinta2">{l.ordem}</span><span className="bolha" data-estado={l.estado === "certa" || l.estado === "errada" ? l.estado : undefined}>{l.letra ?? ""}</span></a></li>)}
        </ol>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-tinta2">
          <span className="inline-flex items-center gap-1.5"><span className="bolha !size-4" data-estado="certa" />Certa</span><span className="inline-flex items-center gap-1.5"><span className="bolha !size-4" data-estado="errada" />Errada</span><span className="inline-flex items-center gap-1.5"><span className="bolha !size-4" />Em branco ou anulada</span></p>
      </nav>
      <div className="mb-4 flex flex-wrap gap-2">{abas.map(([v, r]) => <Link key={v} scroll={false} href={v ? `?ver=${v}` : "?"} aria-current={(ver ?? "") === v ? "true" : undefined} className={`botao ${(ver ?? "") === v ? "botao-principal" : "botao-neutro"}`}>{r}</Link>)}</div>
      {!visiveis.length && <p className="painel p-5 text-tinta2">{ver === "erros" ? "Nenhum erro neste simulado." : "Você não marcou questões para conferir."}</p>}
      <ol className="space-y-5">
        {visiveis.map((l) => (
          <li key={l.questaoId} id={`q${l.ordem}`} className="painel scroll-mt-20 p-5 sm:p-6">
            <Origem q={l.q} posicao={`Questão ${l.ordem}`} />
            {l.estado === "branco" && <p className="mb-3"><Selo tom="aviso">Você deixou em branco</Selo></p>}
            <Corpo q={l.q} escolha={l.letra} gabarito={l.g} />
            <Explicacao q={l.q} gabarito={l.g} />
          </li>
        ))}
      </ol>
    </>
  );
}
