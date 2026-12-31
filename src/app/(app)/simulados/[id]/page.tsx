import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Prova } from "@/componentes/prova";
import { exigirUsuario } from "@/server/contas/sessao";
import { questoesPorId } from "@/server/estudo/questoes";
import { expirou, finalizarSimulado, obterSimulado } from "@/server/estudo/simulados";

export const metadata: Metadata = { title: "Simulado" };
export default async function PaginaSimulado({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario();
  const { id } = await params;
  const s = z.uuid().safeParse(id).success ? await obterSimulado(u.id, id) : null;
  if (!s) notFound();
  if (expirou(s)) await finalizarSimulado(u.id, id);
  if (s.finalizadoEm || expirou(s)) redirect(`/simulados/${id}/resultado`);
  const questoes = await questoesPorId(s.itens.map((i) => i.questaoId), u.id);
  const decorridoSeg = Math.floor((new Date().getTime() - s.iniciadoEm.getTime()) / 1000);
  return <Prova id={id} titulo={s.titulo} questoes={questoes} cronometro={s.cronometro} limiteSeg={s.limiteSeg} decorridoSeg={decorridoSeg} itens={s.itens.map(({ questaoId, letra, marcada }) => ({ questaoId, letra, marcada }))} />;
}
