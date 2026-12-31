import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { FormSimulado } from "@/componentes/form-simulado";
import { Cabecalho, Vazio } from "@/componentes/ui";
import { db, filtrosSalvos } from "@/db";
import { lerUrl, paraUrl } from "@/lib/filtros";
import { exigirUsuario } from "@/server/contas/sessao";
import { opcoesDeFiltro } from "@/server/estudo/questoes";
import { bancoDeRevisao } from "@/server/estudo/revisao";

export const metadata: Metadata = { title: "Novo simulado" };
const MODOS = {
  personalizado: ["Personalizado", "Monte um simulado com questões que já caíram, escolhendo banca, órgão, disciplinas e quantidades."],
  aleatorio: ["Aleatório", "Receba questões variadas, revezando as disciplinas dentro dos filtros que você quiser."],
  revisao: ["Revisão", "O Prova Real escolhe questões dos assuntos em que você mais erra. Quanto mais você evolui em um assunto, menos ele aparece."],
} as const;

export default async function NovoSimulado({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await exigirUsuario();
  const params = await searchParams;
  const modo = params.modo === "aleatorio" || params.modo === "revisao" ? params.modo : "personalizado";
  const filtros = lerUrl(params);
  const [opcoes, salvos, revisao] = await Promise.all([
    opcoesDeFiltro(),
    db.select({ id: filtrosSalvos.id, nome: filtrosSalvos.nome, filtros: filtrosSalvos.filtros }).from(filtrosSalvos).where(eq(filtrosSalvos.usuarioId, u.id)).orderBy(asc(filtrosSalvos.nome)),
    bancoDeRevisao(u.id),
  ]);
  const disciplinas = [...Map.groupBy(revisao, (r) => r.disciplinaId)].map(([id, l]) => ({ id, nome: l[0]!.disciplina, assuntos: l.length }));
  const p = u.preferencias;
  return (
    <>
      <Cabecalho titulo="Novo simulado" texto={MODOS[modo][1]} />
      <nav aria-label="Tipo de simulado" className="mb-5 flex gap-1 border-b border-linha">
        {Object.entries(MODOS).map(([m, [r]]) => <Link key={m} href={`/simulados/novo${paraUrl(m === "revisao" ? {} : filtros, { modo: m })}`} aria-current={m === modo ? "page" : undefined}
          className={`-mb-px border-b-[3px] px-3 py-2.5 font-semibold sm:px-4 ${m === modo ? "border-caneta text-caneta" : "border-transparent text-tinta2 hover:text-tinta"}`}>{r}</Link>)}
      </nav>
      {modo === "revisao" && !revisao.length
        ? <Vazio titulo="Seu banco de revisão está vazio" acao={{ href: "/questoes", rotulo: "Resolver questões" }}>Quando você errar uma questão, o assunto dela entra na revisão e este simulado fica disponível.</Vazio>
        : <FormSimulado key={modo} modo={modo} opcoes={opcoes} inicial={filtros} salvos={salvos} revisao={disciplinas}
            padroes={{ quantidade: p.questoesPorSimulado, cronometro: p.cronometro, concursoAlvo: p.concursoAlvo ?? "", incluirDesatualizadas: !p.ocultarDesatualizadas }} />}
    </>
  );
}
