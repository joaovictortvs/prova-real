import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { salvarQuestao } from "@/app/acoes/admin";
import { FormQuestao } from "@/componentes/form-questao";
import { Aviso, Cabecalho } from "@/componentes/ui";
import { exigirAdmin } from "@/server/contas/sessao";
import { eq } from "drizzle-orm";
import { alternativas, db, questoes } from "@/db";
import { alternarRetirada } from "@/app/acoes/remocao";
import { questoesPorId } from "@/server/estudo/questoes";
import { sugestoes } from "@/server/importacao/sugestoes";

export const metadata: Metadata = { title: "Editar questão" };
export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirAdmin();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [[q], [bruta], s, alts] = await Promise.all([questoesPorId([Number(id)], u.id), db.select().from(questoes).where(eq(questoes.id, Number(id))), sugestoes(), db.select().from(alternativas).where(eq(alternativas.questaoId, Number(id)))]);
  if (!q || !bruta) notFound();
  return (
    <>
      <Cabecalho titulo={`Editar Q${q.id}`} texto={`${q.banca}, ${q.prova}, questão ${q.numero}. Mudar o gabarito refaz a correção das respostas já dadas.`}><form action={alternarRetirada.bind(null, q.id, !bruta.retirada)}><button className={`botao ${bruta.retirada ? "botao-principal" : "botao-perigo"}`}>{bruta.retirada ? "Devolver ao ar" : "Retirar do ar"}</button></form>
        {!bruta.retirada && <Link className="botao botao-neutro" href={`/questoes/${q.id}`}>Ver como estudante</Link>}</Cabecalho>
      {bruta.retirada && <div className="mb-5"><Aviso tom="aviso">Esta questão está fora do ar. Quem já respondeu mantém a estatística, mas não vê mais o conteúdo.</Aviso></div>}
      <FormQuestao acao={salvarQuestao.bind(null, q.id)} sugestoes={s} questao={{ ...q, enunciado: bruta.enunciado, textoApoio: bruta.textoApoio, dificuldade: bruta.dificuldade, alternativas: Object.fromEntries(alts.map((a) => [a.letra, a.texto])), gabarito: bruta.gabarito, comentario: bruta.comentario, comentarioFonte: bruta.comentarioFonte }} />
    </>
  );
}
