"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { responder } from "@/app/acoes/estudo";
import type { Questao } from "@/server/estudo/questoes";
import type { Correcao } from "@/server/estudo/respostas";
import { relativo } from "@/lib/formato";
import { Corpo, Explicacao, Origem } from "./questao";
import { useTempoDeEstudo } from "./tempo";
import { Aviso } from "./ui";

export function ListaDeQuestoes({ questoes }: { questoes: Questao[] }) {
  const colher = useTempoDeEstudo();
  return <ol className="space-y-5">{questoes.map((q) => <li key={q.id}><Resolver q={q} colher={colher} /></li>)}</ol>;
}

function Resolver({ q, colher }: { q: Questao; colher: () => number }) {
  const [escolha, setEscolha] = useState<string | null>(null);
  const [correcao, setCorrecao] = useState<Correcao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const confirmar = () => iniciar(async () => {
    setErro(null);
    try {
      const r = await responder(q.id, escolha!, colher());
      if (r.erro !== undefined) setErro(r.erro); else setCorrecao(r.correcao);
    } catch { setErro("A resposta não foi salva. Verifique a conexão e confirme de novo."); }
  });

  return (
    <article className="painel p-5 sm:p-6" aria-label={`Questão Q${q.id}`}>
      <Origem q={q} />
      <Corpo q={q} escolha={escolha} aoEscolher={setEscolha} gabarito={correcao} travada={pendente} />
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        {!correcao && <button className="botao botao-principal" disabled={!escolha || pendente} onClick={confirmar}>{pendente ? "Corrigindo…" : "Confirmar resposta"}</button>}
        {!correcao && q.ultima && <span className="text-sm text-tinta2">Você já respondeu {relativo(new Date(q.ultima.em))}{q.ultima.correta === null ? "." : q.ultima.correta ? " e acertou." : " e errou."}</span>}
        {correcao && (
          <div className="w-full space-y-2">
            {correcao.correta === null ? <Aviso tom="aviso">Questão anulada pela banca. Ela não conta nas suas estatísticas.</Aviso>
              : correcao.correta ? <Aviso tom="certo">Você acertou. Gabarito: {correcao.gabarito}.</Aviso>
                : <Aviso tom="errado">Você errou. Gabarito: {correcao.gabarito}. {correcao.entrouNaRevisao
                  ? <>O assunto entrou no seu <Link href="/revisao" className="underline">banco de revisão</Link>.</> : <>O assunto voltou para a revisão de amanhã no seu <Link href="/revisao" className="underline">banco de revisão</Link>.</>}</Aviso>}
          </div>
        )}
        {erro && <Aviso tom="errado">{erro}</Aviso>}
      </div>
      {correcao && <Explicacao q={q} gabarito={correcao}><button className="elo" onClick={() => { setCorrecao(null); setEscolha(null); }}>Responder de novo</button></Explicacao>}
    </article>
  );
}
