import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListaDeQuestoes } from "@/componentes/resolver";
import { Cabecalho } from "@/componentes/ui";
import { exigirUsuario } from "@/server/contas/sessao";
import { questoesPorId } from "@/server/estudo/questoes";

type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: `Questão Q${(await params).id}` }; }

export default async function PaginaQuestao({ params }: Props) {
  const u = await exigirUsuario();
  const { id } = await params;
  const [q] = /^\d{1,9}$/.test(id) ? await questoesPorId([Number(id)], u.id) : [];
  if (!q || q.retirada) notFound();
  return (
    <>
      <Cabecalho titulo={`Questão Q${q.id}`}>
        <Link className="botao botao-neutro" href={`/questoes?prova=${q.provaId}`}>Ver a prova inteira</Link>
        {u.papel === "admin" && <Link className="botao botao-neutro" href={`/admin/questoes/${q.id}`}>Editar</Link>}
      </Cabecalho>
      <ListaDeQuestoes questoes={[q]} />
    </>
  );
}
