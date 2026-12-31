import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { salvarQuestao } from "@/app/acoes/admin";
import { FormQuestao } from "@/componentes/form-questao";
import { Cabecalho } from "@/componentes/ui";
import { exigirAdmin } from "@/server/contas/sessao";
import { eq } from "drizzle-orm";
import { db, questoes } from "@/db";
import { questoesPorId } from "@/server/estudo/questoes";
import { sugestoes } from "@/server/importacao/sugestoes";

export const metadata: Metadata = { title: "Editar questão" };
export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirAdmin();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [[q], [bruta], s] = await Promise.all([questoesPorId([Number(id)], u.id), db.select().from(questoes).where(eq(questoes.id, Number(id))), sugestoes()]);
  if (!q || !bruta) notFound();
  return (
    <>
      <Cabecalho titulo={`Editar Q${q.id}`} texto={`${q.banca}, ${q.prova}, questão ${q.numero}. Mudar o gabarito refaz a correção das respostas já dadas.`}><Link className="botao botao-neutro" href={`/questoes/${q.id}`}>Ver como estudante</Link></Cabecalho>
      <FormQuestao acao={salvarQuestao.bind(null, q.id)} sugestoes={s} questao={{ ...q, dificuldade: bruta.dificuldade, alternativas: Object.fromEntries(q.alternativas.map((a) => [a.letra, a.texto])), gabarito: bruta.gabarito, comentario: bruta.comentario, comentarioFonte: bruta.comentarioFonte }} />
    </>
  );
}
