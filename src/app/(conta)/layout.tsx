import type { ReactNode } from "react";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { numero } from "@/lib/formato";
import { Marca } from "@/componentes/ui";
import Link from "next/link";

export const dynamic = "force-dynamic";

/** Linhas de cartão-resposta meramente decorativas. */
const LINHAS = ["B", "D", "A", "C", "", "E", "A", "", "C", "B", "D", "A"];

export default async function LayoutConta({ children }: { children: ReactNode }) {
  const { rows: [t] } = await db.execute<{ q: number; p: number }>(sql`select (select count(*)::int from questoes where not retirada) as q, (select count(*)::int from provas) as p`);
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm"><Marca className="mb-10 text-xl" />{children}<p className="mt-10 text-sm"><Link className="text-tinta2 hover:underline" href="/fontes">Fontes e direitos das questões</Link></p></div>
      </section>
      <aside className="hidden flex-col justify-center gap-8 border-l border-cartao bg-cartao-fundo px-12 lg:flex">
        <div aria-hidden className="grid grid-cols-2 gap-x-10 gap-y-3">
          {LINHAS.map((m, i) => (
            <div key={i} className="flex items-center gap-2"><span className="w-6 text-right text-sm font-semibold text-tinta2">{i + 1}</span>
              {["A", "B", "C", "D", "E"].map((l) => <span key={l} className="bolha !size-6 !text-xs" data-estado={l === m ? "marcada" : undefined}>{l}</span>)}</div>
          ))}
        </div>
        <p className="max-w-[34ch] text-xl font-semibold leading-snug">
          {t!.q ? `${numero(t!.q)} questões de ${numero(t!.p)} provas reais, com a prova e o gabarito originais a um clique.` : "Questões de provas reais, com a origem de cada uma."}
        </p>
      </aside>
    </main>
  );
}
