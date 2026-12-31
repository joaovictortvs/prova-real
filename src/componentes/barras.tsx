import Link from "next/link";
import { porcento } from "@/lib/formato";
import type { Grupo } from "@/server/estudo/estatisticas";

/** Percentual de acerto por grupo. É uma tabela, então os números não dependem da barra. */
export function BarrasDesempenho({ grupos, href, limite }: { grupos: Grupo[]; href?: (g: Grupo) => string; limite?: number }) {
  if (!grupos.length) return <p className="text-tinta2">Ainda não há respostas para mostrar aqui.</p>;
  const linhas = (l: Grupo[]) => (
    <table className="w-full table-fixed text-sm">
      <colgroup><col className="w-[42%]" /><col /><col className="w-20" /></colgroup>
      <thead className="sr-only"><tr><th>Nome</th><th>Percentual de acertos</th><th>Acertos e total</th></tr></thead>
      <tbody>
        {l.map((g) => (
          <tr key={g.id} title={`${g.nome}: ${g.acertos} acertos em ${g.total} respostas`} className="group">
            <th scope="row" className="py-1.5 pr-3 text-left font-medium leading-snug">
              {href ? <Link className="hover:underline" href={href(g)}>{g.nome}</Link> : g.nome}
              {g.detalhe && <span className="block text-[0.8125rem] font-normal text-tinta2">{g.detalhe}</span>}
            </th>
            <td className="py-1.5"><span className="flex items-center gap-2"><span className="h-3.5 shrink-0 rounded-r bg-acertos group-hover:opacity-80" style={{ width: `calc((100% - 3rem) * ${g.acertos / g.total})` }} /><strong className="tabular-nums">{porcento(g.acertos, g.total)}</strong></span></td>
            <td className="py-1.5 text-right tabular-nums text-tinta2">{g.acertos} de {g.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  if (!limite || grupos.length <= limite) return linhas(grupos);
  return <>{linhas(grupos.slice(0, limite))}<details className="mt-1"><summary className="w-fit py-1 text-sm font-semibold text-caneta">Ver mais {grupos.length - limite}</summary>{linhas(grupos.slice(limite))}</details></>;
}
