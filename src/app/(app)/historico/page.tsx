import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho, Paginacao, Selo, Vazio } from "@/componentes/ui";
import { dataHora, duracao, plural } from "@/lib/formato";
import { exigirUsuario } from "@/server/contas/sessao";
import { desempenhoPor, historico } from "@/server/estudo/estatisticas";

export const metadata: Metadata = { title: "Histórico" };
const ORIGEM: Record<string, string> = { avulsa: "Resolução por filtros", simulado: "Simulado", revisao: "Simulado de Revisão" };

export default async function Historico({ searchParams }: { searchParams: Promise<{ resultado?: string; disciplina?: string; pagina?: string }> }) {
  const u = await exigirUsuario();
  const p = await searchParams;
  const resultado = p.resultado === "acertos" || p.resultado === "erros" ? p.resultado : undefined;
  const disciplina = /^\d{1,9}$/.test(p.disciplina ?? "") ? Number(p.disciplina) : undefined;
  const pagina = Math.min(100_000, Math.max(1, Math.floor(Number(p.pagina)) || 1));
  const [{ total, linhas }, disciplinas] = await Promise.all([historico(u.id, { resultado, disciplina }, pagina), desempenhoPor(u.id, "disciplina")]);
  const url = (n: number) => `/historico?${new URLSearchParams({ ...(resultado ? { resultado } : {}), ...(disciplina ? { disciplina: String(disciplina) } : {}), pagina: String(n) })}`;
  return (
    <>
      <Cabecalho titulo="Histórico" texto={`${plural(total, "resposta registrada", "respostas registradas")}.`} />
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <label className="block min-w-40"><span className="mb-1 block text-sm font-semibold">Resultado</span><select name="resultado" defaultValue={resultado ?? ""} className="entrada"><option value="">Todos</option><option value="acertos">Acertos</option><option value="erros">Erros</option></select></label>
        <label className="block min-w-48"><span className="mb-1 block text-sm font-semibold">Disciplina</span><select name="disciplina" defaultValue={disciplina ?? ""} className="entrada"><option value="">Todas</option>{disciplinas.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}</select></label>
        <button className="botao botao-neutro">Aplicar</button>
      </form>
      {!linhas.length ? <Vazio titulo="Nenhuma resposta aqui" acao={{ href: "/questoes", rotulo: "Resolver questões" }}>Cada questão que você responder aparece nesta lista.</Vazio> : (
        <ul className="painel divide-y divide-linha">
          {linhas.map((l) => (
            <li key={l.id} className="grid gap-x-5 gap-y-1 px-5 py-3.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]">
              <span>{l.correta === null ? <Selo tom="aviso">Anulada</Selo> : l.correta ? <Selo tom="certo">Acertou</Selo> : <Selo tom="errado">Errou</Selo>}</span>
              <div className="min-w-0"><Link href={`/questoes/${l.questaoId}`} className="line-clamp-2 font-medium hover:underline">{l.trecho}</Link><p className="text-sm text-tinta2">Q{l.questaoId}, {l.disciplina}, {l.assunto}. {l.banca}, {l.prova}.</p></div>
              <p className="text-sm text-tinta2 sm:text-right">{dataHora(new Date(l.em))}<br />{ORIGEM[l.origem]}, {duracao(l.tempoSeg)}</p>
            </li>
          ))}
        </ul>
      )}
      <Paginacao pagina={pagina} total={total} porPagina={25} url={url} />
    </>
  );
}
