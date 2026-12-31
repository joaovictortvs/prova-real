import { and, eq, sql } from "drizzle-orm";
import { alternativas, db, questoes, respostas, revisoes, type Tx } from "@/db";
import { aoErrarPrimeiraVez, aoResponder } from "@/lib/revisao";
import type { Gabarito } from "./questoes";

export type EntradaResposta = { usuarioId: string; questaoId: number; letra: string; tempoSeg: number; origem?: "avulsa" | "simulado" | "revisao"; simuladoId?: string; agora?: Date };
export type Correcao = Gabarito & { correta: boolean | null; entrouNaRevisao: boolean };

/** Além disso, provavelmente a aba ficou aberta: não conta como estudo. */
const TEMPO_MAXIMO = 1800;

export class ErroDeEstudo extends Error {}

/** Corrige no servidor, grava a resposta e atualiza a revisão, tudo na mesma transação. */
export async function registrarResposta(tx: Tx, e: EntradaResposta): Promise<Correcao> {
  const agora = e.agora ?? new Date();
  const [q] = await tx.select().from(questoes).where(eq(questoes.id, e.questaoId));
  if (!q || (q.retirada && !e.simuladoId)) throw new ErroDeEstudo("Questão não encontrada.");
  const valida = q.tipo === "certo_errado" ? /^[CE]$/.test(e.letra)
    : (await tx.select({ l: alternativas.letra }).from(alternativas).where(and(eq(alternativas.questaoId, q.id), eq(alternativas.letra, e.letra)))).length === 1;
  if (!valida) throw new ErroDeEstudo("Escolha uma das alternativas da questão.");

  const correta = q.anulada ? null : q.gabarito === e.letra;
  await tx.insert(respostas).values({
    usuarioId: e.usuarioId, questaoId: q.id, letra: e.letra, correta, tempoSeg: Math.min(TEMPO_MAXIMO, Math.max(0, Math.round(e.tempoSeg) || 0)),
    origem: e.origem ?? "avulsa", simuladoId: e.simuladoId ?? null, em: agora,
  });
  let entrouNaRevisao = false;
  if (correta !== null) {
    await tx.update(questoes).set({ totalRespostas: sql`${questoes.totalRespostas} + 1`, totalAcertos: sql`${questoes.totalAcertos} + ${correta ? 1 : 0}` }).where(eq(questoes.id, q.id));
    entrouNaRevisao = await atualizarRevisao(tx, e.usuarioId, q.subassuntoId ?? q.assuntoId, correta, agora);
  }
  return { correta, gabarito: q.gabarito, comentario: q.comentario, comentarioFonte: q.comentarioFonte, entrouNaRevisao };
}

/** O que entra no banco de revisão é o conteúdo, não a questão. Devolve true se é novo. */
async function atualizarRevisao(tx: Tx, usuarioId: string, assuntoId: number, correta: boolean, agora: Date) {
  const chave = and(eq(revisoes.usuarioId, usuarioId), eq(revisoes.assuntoId, assuntoId));
  if (!correta) {
    const nova = await tx.insert(revisoes).values({ usuarioId, assuntoId, adicionadoEm: agora, ...aoErrarPrimeiraVez(agora) }).onConflictDoNothing().returning();
    if (nova.length) return true;
  }
  const [atual] = await tx.select().from(revisoes).where(chave).for("update");
  if (atual) await tx.update(revisoes).set(aoResponder(atual, correta, agora)).where(chave);
  return false;
}

export const responder = (e: EntradaResposta) => db.transaction((tx) => registrarResposta(tx, e));
