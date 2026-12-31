import { and, eq, gt, isNull, desc, sql } from "drizzle-orm";
import { db, pedidosRemocao, questoes, tentativasAcesso } from "@/db";

export class ErroDePedido extends Error {}

export async function registrarPedido(d: { nome: string; email: string; questoes: string; motivo: string }, ip: string) {
  const chave = `remocao:${ip}`;
  const [t] = await db.select({ n: sql<number>`count(*)::int` }).from(tentativasAcesso).where(and(eq(tentativasAcesso.chave, chave), gt(tentativasAcesso.em, new Date(Date.now() - 15 * 60_000))));
  if (t!.n >= 5) throw new ErroDePedido("Muitos pedidos seguidos. Espere 15 minutos e tente de novo.");
  await db.insert(tentativasAcesso).values({ chave });
  const [p] = await db.insert(pedidosRemocao).values(d).returning({ id: pedidosRemocao.id });
  return p!.id;
}
export const pedidosAbertos = () => db.select().from(pedidosRemocao).where(isNull(pedidosRemocao.resolvidoEm)).orderBy(desc(pedidosRemocao.em)).limit(100);
export const resolverPedido = (id: number) => db.update(pedidosRemocao).set({ resolvidoEm: new Date() }).where(eq(pedidosRemocao.id, id));
export const mudarRetirada = (id: number, retirada: boolean) => db.update(questoes).set({ retirada, atualizadaEm: new Date() }).where(eq(questoes.id, id));
