import Link from "next/link";
import type { ReactNode } from "react";
import { paraUrl } from "@/lib/filtros";
import { DIFICULDADES } from "@/lib/rotulos";
import type { Gabarito, Questao } from "@/server/estudo/questoes";
import { Selo } from "./ui";

export const caminhoAssunto = (q: Pick<Questao, "assunto" | "subassunto">) => (q.subassunto ? `${q.assunto} › ${q.subassunto}` : q.assunto);

/** Trechos de código chegam com recuo em espaços fixos. */
const CODIGO = /\u00a0{2}/;

export function Texto({ children, className = "" }: { children: string; className?: string }) {
  return <div className={`prova space-y-3 ${className}`}>{children.split(/\n{2,}/).map((p, i) => <p key={i} className={`whitespace-pre-line ${CODIGO.test(p) ? "font-mono text-[0.9em]" : ""}`}>{p}</p>)}</div>;
}

export function Origem({ q, posicao }: { q: Questao; posicao?: string }) {
  return (
    <div className="mb-4 border-b border-linha pb-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {posicao && <span className="text-base font-bold">{posicao}</span>}
        <Link href={`/questoes/${q.id}`} className="font-semibold text-tinta2 hover:underline">Q{q.id}</Link>
        <span className="font-semibold">{q.disciplina}</span>
        <span className="text-tinta2">{caminhoAssunto(q)}</span>
        {q.classificacao === "automatica" && <span title="Disciplina ou assunto atribuídos por classificação automática. Pode haver erro."><Selo>Assunto automático</Selo></span>}
        {q.dificuldade && <Selo>{DIFICULDADES[q.dificuldade as keyof typeof DIFICULDADES]}</Selo>}
        {q.anulada && <Selo tom="aviso">Anulada</Selo>}
        {q.retirada && <Selo tom="aviso">Retirada do ar</Selo>}
        {q.desatualizada && <Selo tom="aviso">Desatualizada</Selo>}
      </div>
      <p className="mt-1.5 text-tinta2">
        <strong className="font-semibold text-tinta">{q.banca}, {q.ano}.</strong> {q.prova}{q.prova.includes(q.orgao) ? "" : `, ${q.orgao}`}{q.uf ? ` (${q.uf})` : ""}{q.cargo && !q.prova.includes(q.cargo) ? `, ${q.cargo}` : ""}, questão {q.numero}.
      </p>
    </div>
  );
}

const CERTO_ERRADO = [{ letra: "C", texto: "Certo" }, { letra: "E", texto: "Errado" }];

/**
 * Enunciado e alternativas. Sem `gabarito`, as alternativas são selecionáveis;
 * com ele, mostram o resultado.
 */
export function Corpo({ q, escolha, aoEscolher, gabarito, travada }: { q: Questao; escolha: string | null; aoEscolher?: (l: string) => void; gabarito?: Gabarito | null; travada?: boolean }) {
  const opcoes = q.tipo === "certo_errado" ? CERTO_ERRADO : q.alternativas;
  const fechada = !!gabarito || travada || q.retirada;
  return (
    <>
      {q.alerta && <p className="mb-4 rounded-lg bg-aviso-fundo px-3.5 py-2.5 text-sm font-medium text-aviso">{q.alerta}</p>}
      {q.textoApoio && <Texto className="mb-4 border-l-2 border-linha pl-4">{q.textoApoio}</Texto>}
      <Texto>{q.enunciado}</Texto>
      <fieldset className="mt-5 space-y-1.5" disabled={fechada}>
        <legend className="sr-only">Alternativas da questão {q.numero}</legend>
        {opcoes.map((o) => {
          const minha = escolha === o.letra, certa = gabarito?.gabarito === o.letra;
          const estado = gabarito ? (certa ? "certa" : minha ? (gabarito.gabarito ? "errada" : "marcada") : undefined) : minha ? "marcada" : undefined;
          return (
            <label key={o.letra} className={`flex items-start gap-3 rounded-lg px-2.5 py-2 has-focus-visible:outline-2 has-focus-visible:outline-caneta ${certa ? "bg-certo-fundo" : estado === "errada" ? "bg-errado-fundo" : minha ? "bg-caneta-fraca" : fechada ? "" : "hover:bg-fundo"}`}>
              <input type="radio" name={`q${q.id}`} value={o.letra} checked={minha} {...(aoEscolher ? { onChange: () => aoEscolher(o.letra) } : { readOnly: true })} className="sr-only" />
              <span className="bolha mt-0.5" data-estado={estado} aria-hidden>{o.letra}</span>
              <span className={`prova min-w-0 flex-1 whitespace-pre-line ${CODIGO.test(o.texto) ? "font-mono !text-[0.95rem]" : ""}`}><span className="sr-only">{o.letra}: </span>{o.texto}
                {gabarito && certa && <span className="ml-2 font-sans text-sm font-bold text-certo">Gabarito</span>}
                {gabarito && minha && !certa && gabarito.gabarito && <span className="ml-2 font-sans text-sm font-bold text-errado">Sua resposta</span>}
              </span>
            </label>
          );
        })}
      </fieldset>
    </>
  );
}

export function Explicacao({ q, gabarito, children }: { q: Questao; gabarito: Gabarito; children?: ReactNode }) {
  return (
    <div className="mt-4 space-y-3 border-t border-linha pt-4 text-sm">
      <div>
        <h3 className="font-bold">Comentário</h3>
        {gabarito.comentario
          ? <><Texto className="mt-1 !text-base">{gabarito.comentario}</Texto>{gabarito.comentarioFonte && <p className="mt-1 text-tinta2">Fonte: {gabarito.comentarioFonte}.</p>}</>
          : <p className="mt-1 text-tinta2">Esta questão ainda não tem comentário. Consulte a prova e o gabarito originais nos links abaixo.</p>}
      </div>
      {q.gabaritoStatus === "preliminar" && <p className="text-tinta2">A fonte traz o gabarito preliminar desta prova. A banca pode ter alterado a resposta após os recursos.</p>}
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Link className="elo" href={`/questoes${paraUrl({ assunto: [q.subassuntoId ?? q.assuntoId], situacao: "nao_resolvidas" })}`}>Resolver outras deste assunto</Link>
        {q.urlProva && <a className="elo" href={q.urlProva} target="_blank" rel="noreferrer">Prova original</a>}
        {q.urlGabarito && <a className="elo" href={q.urlGabarito} target="_blank" rel="noreferrer">Gabarito original</a>}
        <Link className="elo" href={`/fontes?questao=Q${q.id}#pedido`}>Pedir remoção</Link>
        {children}
      </div>
    </div>
  );
}
