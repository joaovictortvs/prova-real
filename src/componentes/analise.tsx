import Link from "next/link";
import { paraUrl } from "@/lib/filtros";
import { plural, porcento } from "@/lib/formato";
import { MINIMO_ANALISE, type Analise } from "@/server/estudo/estatisticas";

export function Prioridades({ analise }: { analise: Analise }) {
  if (analise.insuficiente) return <p className="text-tinta2">Para apontar prioridades com segurança, a análise precisa de pelo menos {MINIMO_ANALISE} respostas em um mesmo assunto. <Link className="elo" href="/questoes">Resolver questões</Link></p>;
  if (!analise.fracos.length) return <p className="text-tinta2">Nenhum assunto com {MINIMO_ANALISE} ou mais respostas está abaixo de 70% de acertos. Avance para assuntos novos ou aumente a quantidade de questões.</p>;
  return (
    <ol className="divide-y divide-linha">
      {analise.fracos.map((f, i) => (
        <li key={f.id} className="flex gap-3.5 py-3 first:pt-0 last:pb-0">
          <span className="w-5 shrink-0 text-lg font-bold leading-snug text-tinta2">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-snug">{f.nome}</p>
            <p className="text-sm text-tinta2">{f.detalhe}. {porcento(f.acertos, f.total)} de acertos em {plural(f.total, "resposta", "respostas")}; {plural(f.incidencia, "questão", "questões")} deste assunto no banco.</p>
          </div>
          <Link className="botao botao-neutro shrink-0 self-center" href={`/questoes${paraUrl({ assunto: [f.id] })}`} aria-label={`Praticar ${f.nome}`}>Praticar</Link>
        </li>
      ))}
    </ol>
  );
}
