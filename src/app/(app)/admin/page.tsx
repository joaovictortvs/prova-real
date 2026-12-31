import { desc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Importador } from "@/componentes/importador";
import { Cabecalho, Secao } from "@/componentes/ui";
import { db, importacoes } from "@/db";
import { dataHora, numero } from "@/lib/formato";
import { SEM_ASSUNTO } from "@/lib/rotulos";
import { exigirAdmin } from "@/server/contas/sessao";

export const metadata: Metadata = { title: "Administração" };
export default async function Admin() {
  await exigirAdmin();
  const [{ rows: [t] }, { rows: fontes }, ultimas] = await Promise.all([
    db.execute<{ q: number; p: number; sem: number; auto: number; com: number }>(sql`select count(*)::int as q, count(distinct prova_id)::int as p, count(*) filter (where a.nome = ${SEM_ASSUNTO})::int as sem, count(*) filter (where classificacao = 'automatica')::int as auto, count(comentario)::int as com from questoes q join assuntos a on a.id = q.assunto_id`),
    db.execute<{ nome: string; url: string | null; licenca: string | null; n: number }>(sql`select f.nome, f.url, f.licenca, count(q.id)::int as n from fontes f join provas p on p.fonte_id = f.id join questoes q on q.prova_id = p.id group by f.id order by n desc`),
    db.select().from(importacoes).orderBy(desc(importacoes.em)).limit(15),
  ]);
  return (
    <>
      <Cabecalho titulo="Administração" texto="Amplie e corrija o banco de questões."><Link className="botao botao-neutro" href="/admin/questoes">Editar questões</Link><Link className="botao botao-principal" href="/admin/questoes/nova">Cadastrar questão</Link></Cabecalho>
      <div className="space-y-5">
        <dl className="painel grid grid-cols-2 gap-5 p-5 lg:grid-cols-5">
          {([["Questões", t!.q], ["Provas", t!.p], ["Com comentário", t!.com], ["Classificação automática", t!.auto], ["Sem assunto definido", t!.sem]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-tinta2">{k}</dt><dd className="text-2xl font-bold tracking-tight">{numero(v)}</dd></div>)}
        </dl>
        <Secao titulo="Importar questões" texto="Só importe questões de provas reais, com fonte que permita o uso. Reenviar a mesma prova atualiza as questões em vez de duplicar." acao={<a className="elo text-sm" href="/modelo-importacao.csv" download>Baixar modelo CSV</a>}><Importador /></Secao>
        <Secao titulo="Fontes no banco">{fontes.length ? <ul className="divide-y divide-linha">{fontes.map((f) => <li key={f.nome} className="flex justify-between gap-4 py-2"><span>{f.url ? <a className="elo" href={f.url} target="_blank" rel="noreferrer">{f.nome}</a> : f.nome}{f.licenca && <span className="text-tinta2"> (licença {f.licenca})</span>}</span><strong className="tabular-nums">{numero(f.n)}</strong></li>)}</ul> : <p className="text-tinta2">Nenhuma fonte ainda.</p>}</Secao>
        <Secao titulo="Últimas importações">{ultimas.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-tinta2"><tr>{["Arquivo", "Data", "Novas", "Atualizadas", "Sem mudança", "Erros"].map((h) => <th key={h} className="py-1 pr-4 font-semibold">{h}</th>)}</tr></thead><tbody>{ultimas.map((i) => <tr key={i.id} className="border-t border-linha tabular-nums"><td className="py-2 pr-4 font-medium">{i.arquivo}</td><td className="pr-4">{dataHora(i.em)}</td><td className="pr-4">{i.criadas}</td><td className="pr-4">{i.atualizadas}</td><td className="pr-4">{i.inalteradas}</td><td>{i.erros.length}</td></tr>)}</tbody></table></div> : <p className="text-tinta2">Nenhum arquivo importado por aqui ainda.</p>}</Secao>
      </div>
    </>
  );
}
