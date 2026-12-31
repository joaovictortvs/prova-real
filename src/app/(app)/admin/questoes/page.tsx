import { sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho, Paginacao, Vazio } from "@/componentes/ui";
import { db } from "@/db";
import { plural } from "@/lib/formato";
import { SEM_ASSUNTO } from "@/lib/rotulos";
import { exigirAdmin } from "@/server/contas/sessao";
import { condicoes, DE } from "@/server/estudo/questoes";

export const metadata: Metadata = { title: "Editar questões" };
const POR_PAGINA = 30;
export default async function AdminQuestoes({ searchParams }: { searchParams: Promise<{ q?: string; ver?: string; pagina?: string }> }) {
  const u = await exigirAdmin();
  const p = await searchParams;
  const pagina = Math.min(100_000, Math.max(1, Math.floor(Number(p.pagina)) || 1));
  const retiradas = p.ver === "retiradas";
  const onde = retiradas ? sql`q.retirada` : sql`${condicoes({ q: typeof p.q === "string" ? p.q.trim().slice(0, 200) || undefined : undefined }, u.id)} ${p.ver === "sem_assunto" ? sql`and a.nome = ${SEM_ASSUNTO}` : p.ver === "automatica" ? sql`and q.classificacao = 'automatica'` : p.ver === "sem_comentario" ? sql`and q.comentario is null` : sql``}`;
  const [{ rows: [t] }, { rows }] = await Promise.all([
    db.execute<{ n: number }>(sql`select count(*)::int as n from ${DE} where ${onde}`),
    db.execute<{ id: number; trecho: string; disciplina: string; assunto: string; banca: string; prova: string; numero: number }>(sql`select q.id, left(q.enunciado, 140) as trecho, d.nome as disciplina, a.nome as assunto, b.sigla as banca, p.nome as prova, q.numero from ${DE} where ${onde} order by q.id limit ${POR_PAGINA} offset ${(pagina - 1) * POR_PAGINA}`),
  ]);
  return (
    <>
      <Cabecalho titulo="Editar questões" texto={plural(t!.n, "questão", "questões")}><Link className="botao botao-principal" href="/admin/questoes/nova">Cadastrar questão</Link></Cabecalho>
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <label className="block flex-1 basis-60"><span className="mb-1 block text-sm font-semibold">Buscar</span><input type="search" name="q" defaultValue={p.q} placeholder="Texto ou código, como Q120" className="entrada" /></label>
        <label className="block"><span className="mb-1 block text-sm font-semibold">Mostrar</span><select name="ver" defaultValue={p.ver ?? ""} className="entrada"><option value="">Todas</option><option value="sem_assunto">Sem assunto definido</option><option value="automatica">Classificação automática</option><option value="sem_comentario">Sem comentário</option><option value="retiradas">Retiradas do ar</option></select></label>
        <button className="botao botao-neutro">Buscar</button>
      </form>
      {rows.length ? <ul className="painel divide-y divide-linha">{rows.map((q) => <li key={q.id} className="px-5 py-3"><Link href={`/admin/questoes/${q.id}`} className="line-clamp-1 font-medium hover:underline">{q.trecho}</Link><p className="text-sm text-tinta2">Q{q.id}, {q.disciplina}, {q.assunto}. {q.banca}, {q.prova}, questão {q.numero}.</p></li>)}</ul> : <Vazio titulo="Nenhuma questão encontrada" />}
      <Paginacao pagina={pagina} total={t!.n} porPagina={POR_PAGINA} url={(n) => `/admin/questoes?${new URLSearchParams({ ...(p.q ? { q: p.q } : {}), ...(p.ver ? { ver: p.ver } : {}), pagina: String(n) })}`} />
    </>
  );
}
