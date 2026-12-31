import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PainelFiltros } from "@/componentes/painel-filtros";
import { ListaDeQuestoes } from "@/componentes/resolver";
import { Cabecalho, Paginacao, Vazio } from "@/componentes/ui";
import { db, filtrosSalvos } from "@/db";
import { lerUrl, paraUrl } from "@/lib/filtros";
import { plural } from "@/lib/formato";
import { exigirUsuario } from "@/server/contas/sessao";
import { listarQuestoes, opcoesDeFiltro } from "@/server/estudo/questoes";

export const metadata: Metadata = { title: "Questões" };

export default async function Questoes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirUsuario();
  const params = await searchParams;
  const filtros = lerUrl(params);
  const pagina = Math.min(100_000, Math.max(1, Math.floor(Number(params.pagina)) || 1));
  const porPagina = u.preferencias.questoesPorPagina;
  const padrao = u.preferencias.ocultarDesatualizadas ? "nao" : undefined;
  const [{ total, questoes }, opcoes, salvos] = await Promise.all([
    listarQuestoes({ ...filtros, desatualizadas: filtros.desatualizadas ?? padrao }, u.id, pagina, porPagina),
    opcoesDeFiltro(),
    db.select({ id: filtrosSalvos.id, nome: filtrosSalvos.nome, filtros: filtrosSalvos.filtros }).from(filtrosSalvos).where(eq(filtrosSalvos.usuarioId, u.id)).orderBy(asc(filtrosSalvos.nome)),
  ]);
  const chave = paraUrl(filtros, { pagina });
  return (
    <>
      <Cabecalho titulo="Questões" texto={`${plural(total, "questão encontrada", "questões encontradas")}. Os filtros se combinam: a questão precisa atender a todos.`} />
      <PainelFiltros key={paraUrl(filtros)} opcoes={opcoes} inicial={filtros} salvos={salvos} incluirDesatualizadas={!u.preferencias.ocultarDesatualizadas} />
      {questoes.length ? <ListaDeQuestoes key={chave} questoes={questoes} />
        : <Vazio titulo="Nenhuma questão com esses filtros">O número ao lado de cada opção mostra quantas questões ela tem no banco. Remova um filtro ou importe novas provas.</Vazio>}
      <Paginacao pagina={pagina} total={total} porPagina={porPagina} url={(p) => `/questoes${paraUrl(filtros, { pagina: p })}`} />
    </>
  );
}
