import { sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { FormRemocao } from "@/componentes/form-remocao";
import { Cabecalho, Marca, Secao } from "@/componentes/ui";
import { db } from "@/db";
import { numero, plural } from "@/lib/formato";

export const metadata: Metadata = { title: "Fontes e direitos" };
export const dynamic = "force-dynamic";

export default async function Fontes({ searchParams }: { searchParams: Promise<{ questao?: string }> }) {
  const { questao } = await searchParams;
  const { rows } = await db.execute<{ nome: string; url: string | null; licenca: string | null; bancas: string; de: number; ate: number; provas: number; n: number }>(sql`
    select f.nome, f.url, f.licenca, string_agg(distinct b.sigla, ', ') as bancas, min(p.ano)::int as de, max(p.ano)::int as ate, count(distinct p.id)::int as provas, count(q.id)::int as n
    from fontes f join provas p on p.fonte_id = f.id join concursos c on c.id = p.concurso_id join bancas b on b.id = c.banca_id join questoes q on q.prova_id = p.id and not q.retirada group by f.id order by n desc`);
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/" className="mb-8 inline-block"><Marca /></Link>
      <Cabecalho titulo="Fontes e direitos" texto="De onde vêm as questões e como pedir a remoção de um conteúdo." />
      <div className="space-y-5">
        <Secao titulo="Origem das questões" texto="Todas são de provas aplicadas. Cada questão mostra a banca, a prova, o ano e o número original.">
          {rows.length ? <ul className="divide-y divide-linha">{rows.map((f) => (
            <li key={f.nome} className="py-3 first:pt-0 last:pb-0">
              <p className="font-bold">{f.url ? <a className="elo" href={f.url} target="_blank" rel="noreferrer">{f.nome}</a> : f.nome}</p>
              <p className="text-sm text-tinta2">{plural(f.n, "questão", "questões")} de {plural(f.provas, "prova", "provas")}, {f.de === f.ate ? `de ${numero(f.de).replace(".", "")}` : `de ${f.de} a ${f.ate}`}. Banca: {f.bancas}.{f.licenca ? ` Licença: ${f.licenca}.` : ""}</p>
            </li>))}</ul> : <p className="text-tinta2">O banco ainda não tem questões.</p>}
        </Secao>
        <Secao titulo="Sobre este site">
          <div className="max-w-[70ch] space-y-2">
            <p>O Prova Real é gratuito e serve para estudo. Não tem vínculo com as bancas, os órgãos ou a OAB, nem é apoiado por eles. Nomes e siglas aparecem só para identificar a origem das provas.</p>
            <p>As provas e os textos citados nelas pertencem aos seus autores ou titulares. Comentários e classificação por assunto não são das bancas e podem ter erros. Em caso de dúvida, vale o documento oficial.</p>
          </div>
        </Secao>
        <div id="pedido" className="scroll-mt-6"><Secao titulo="Pedir a remoção de um conteúdo" texto="Se você é titular de direitos sobre uma questão ou um texto publicado aqui, envie o pedido. Ele chega à administração do site.">
          <FormRemocao questao={typeof questao === "string" ? questao.slice(0, 100) : undefined} />
        </Secao></div>
      </div>
    </main>
  );
}
