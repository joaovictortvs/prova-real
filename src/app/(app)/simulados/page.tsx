import type { Metadata } from "next";
import Link from "next/link";
import { excluirSimulado } from "@/app/acoes/estudo";
import { BotaoExcluir } from "@/componentes/botao-excluir";
import { Cabecalho, Selo, Vazio } from "@/componentes/ui";
import { dataHora, porcento } from "@/lib/formato";
import { TIPOS_SIMULADO } from "@/lib/rotulos";
import { exigirUsuario } from "@/server/contas/sessao";
import { listarSimulados } from "@/server/estudo/simulados";

export const metadata: Metadata = { title: "Simulados" };
export default async function Simulados() {
  const u = await exigirUsuario();
  const lista = await listarSimulados(u.id);
  return (
    <>
      <Cabecalho titulo="Simulados" texto="Escolha como montar o próximo ou retome um que ficou aberto."><Link className="botao botao-principal" href="/simulados/novo">Novo simulado</Link></Cabecalho>
      {!lista.length ? <Vazio titulo="Você ainda não fez nenhum simulado" acao={{ href: "/simulados/novo", rotulo: "Montar o primeiro simulado" }}>Escolha disciplinas, bancas e quantidade, ou deixe o Prova Real sortear.</Vazio> : (
        <ul className="painel divide-y divide-linha">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1 basis-60">
                <Link href={`/simulados/${s.id}${s.finalizadoEm ? "/resultado" : ""}`} className="font-bold hover:underline">{s.titulo}</Link>
                <p className="text-sm text-tinta2">{TIPOS_SIMULADO[s.tipo]}, iniciado em {dataHora(s.iniciadoEm)}</p>
              </div>
              {s.finalizadoEm ? <p className="text-right"><strong className="block text-lg leading-tight">{porcento(s.acertos, s.total)}</strong><span className="text-sm text-tinta2">{s.acertos} de {s.total}</span></p>
                : <p className="flex items-center gap-3"><Selo tom="aviso">Em andamento, {s.respondidas} de {s.total}</Selo><Link className="botao botao-principal" href={`/simulados/${s.id}`}>Continuar</Link></p>}
              <BotaoExcluir acao={excluirSimulado.bind(null, s.id)} rotulo="Excluir" pergunta={s.finalizadoEm ? "Excluir? As respostas continuam nas estatísticas." : "Excluir este simulado?"} descricao={`Excluir ${s.titulo}`} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
