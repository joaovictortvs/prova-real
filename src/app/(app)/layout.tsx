import { and, eq, lte, sql } from "drizzle-orm";
import type { ReactNode } from "react";
import { Menu } from "@/componentes/menu";
import { db, revisoes } from "@/db";
import { exigirUsuario } from "@/server/contas/sessao";

export default async function LayoutApp({ children }: { children: ReactNode }) {
  const u = await exigirUsuario();
  const [v] = await db.select({ n: sql<number>`count(*)::int` }).from(revisoes).where(and(eq(revisoes.usuarioId, u.id), lte(revisoes.proximaEm, new Date())));
  return (
    <div className="lg:flex">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-papel focus:px-3 focus:py-2">Pular para o conteúdo</a>
      <Menu nome={u.nome} admin={u.papel === "admin"} vencidas={v!.n} />
      <main id="conteudo" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9"><div className="mx-auto max-w-5xl">{children}</div></main>
    </div>
  );
}
