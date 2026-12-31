"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { contar, criarSimulado } from "@/app/acoes/estudo";
import { paraUrl, type Filtros } from "@/lib/filtros";
import { numero, plural } from "@/lib/formato";
import { CRONOMETROS } from "@/lib/rotulos";
import type { Opcoes } from "@/server/estudo/questoes";
import { CamposFiltro } from "./campos-filtro";
import type { FiltroSalvo } from "./painel-filtros";
import { Aviso, Campo } from "./ui";

type Modo = "personalizado" | "aleatorio" | "revisao";
type Contagem = Awaited<ReturnType<typeof contar>>;
type Crono = keyof typeof CRONOMETROS;

export function FormSimulado({ modo, opcoes, inicial, salvos, padroes, revisao }: {
  modo: Modo; opcoes: Opcoes; inicial: Filtros; salvos: FiltroSalvo[];
  padroes: { quantidade: number; cronometro: Crono; concursoAlvo: string; incluirDesatualizadas: boolean };
  /** Disciplinas presentes no banco de revisão do usuário. */
  revisao: { id: number; nome: string; assuntos: number }[];
}) {
  const [f, setF] = useState<Filtros>(inicial);
  const [alvo, setAlvo] = useState(padroes.concursoAlvo);
  const [quantidade, setQuantidade] = useState(String(padroes.quantidade));
  const [distribuicao, setDistribuicao] = useState<"proporcional" | "equilibrada" | "por_disciplina">(modo === "aleatorio" ? "equilibrada" : "proporcional");
  const [porDisciplina, setPorDisciplina] = useState<Record<string, string>>({});
  const [crono, setCrono] = useState<Crono>(padroes.cronometro);
  const [limite, setLimite] = useState("");
  const [contagem, setContagem] = useState<Contagem | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();

  const efetivo: Filtros = { ...f, desatualizadas: f.desatualizadas ?? (padroes.incluirDesatualizadas ? undefined : "nao") };
  const chave = JSON.stringify(efetivo);
  useEffect(() => {
    if (modo === "revisao") return;
    let valido = true;
    const t = setTimeout(() => contar(JSON.parse(chave)).then((c) => { if (valido) setContagem(c); }).catch(() => { if (valido) setContagem(null); }), 250);
    return () => { valido = false; clearTimeout(t); };
  }, [chave, modo]);

  const porDisc = distribuicao === "por_disciplina" && modo === "personalizado";
  const totalPedido = porDisc ? Object.values(porDisciplina).reduce((s, v) => s + (Number(v) || 0), 0) : Number(quantidade) || 0;
  const titulo = modo === "revisao" ? "Simulado de Revisão" : modo === "aleatorio" ? "Simulado aleatório" : alvo.trim() ? `Simulado para ${alvo.trim()}` : "Simulado personalizado";

  const criar = () => iniciar(async () => {
    setErro(null);
    let r: Awaited<ReturnType<typeof criarSimulado>>;
    try { r = await criarSimulado({
      tipo: modo, titulo, filtros: efetivo, distribuicao: porDisc ? "por_disciplina" : modo === "aleatorio" ? "equilibrada" : "proporcional",
      quantidade: porDisc ? Math.max(1, totalPedido) : Number(quantidade || NaN),
      ...(porDisc ? { porDisciplina: Object.fromEntries(Object.entries(porDisciplina).map(([k, v]) => [k, Number(v) || 0])) } : {}),
      cronometro: crono, ...(crono === "regressivo" ? { limiteMin: Number(limite || Math.min(600, totalPedido * 3)) } : {}),
    }); } catch { setErro("Não foi possível criar o simulado. Verifique a conexão e tente de novo."); return; }
    if (r.erro !== undefined) setErro(r.erro); else iniciar(() => router.push(`/simulados/${r.id}`));
  });

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); criar(); }}>
      {modo === "personalizado" && (
        <div className="painel p-5">
          <Campo rotulo="Concurso que você vai prestar" dica="Serve para dar nome ao simulado. As questões vêm dos filtros abaixo, então dá para usar provas de outros estados ou órgãos." className="max-w-xl">
            <input className="entrada" maxLength={120} placeholder="Exemplo: Polícia Civil de São Paulo" value={alvo} onChange={(e) => setAlvo(e.target.value)} />
          </Campo>
        </div>
      )}
      {modo === "revisao" ? (
        <div className="painel p-5">
          <fieldset><legend className="font-bold">Disciplinas</legend>
            <p className="mb-3 text-sm text-tinta2">Sem marcar nenhuma, o simulado usa todos os assuntos do seu banco de revisão, com mais questões dos prioritários.</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2">{revisao.map((d) => (
              <label key={d.id} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-caneta" checked={f.disciplina?.includes(d.id) ?? false}
                onChange={(e) => setF({ disciplina: e.target.checked ? [...(f.disciplina ?? []), d.id] : f.disciplina?.filter((x) => x !== d.id) })} />{d.nome} <span className="text-sm text-tinta2">({plural(d.assuntos, "assunto", "assuntos")})</span></label>))}
            </div>
          </fieldset>
        </div>
      ) : (
        <div className="painel p-5">
          <h2 className="mb-4 font-bold">De onde vêm as questões</h2>
          {salvos.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">Usar filtro salvo</span>{salvos.map((s) => <button key={s.id} type="button" className="botao botao-neutro !min-h-8 text-sm" onClick={() => setF(s.filtros)}>{s.nome}</button>)}</div>}
          <CamposFiltro opcoes={opcoes} valor={f} aoMudar={setF} incluirDesatualizadas={padroes.incluirDesatualizadas} />
          <p className="mt-4 border-t border-linha pt-3 text-sm font-semibold" aria-live="polite">{contagem ? `${plural(contagem.total, "questão disponível", "questões disponíveis")} com esses filtros.` : "Contando questões…"} {contagem?.total === 0 && <Link className="elo" href={`/questoes${paraUrl(f)}`}>Ver o que falta no banco</Link>}</p>
        </div>
      )}
      <div className="painel grid gap-5 p-5 sm:grid-cols-2">
        <div className="space-y-4">
          {modo === "personalizado" && (
            <fieldset><legend className="mb-1 text-sm font-semibold">Como dividir as questões</legend>
              {([["proporcional", "Sortear entre todas as filtradas"], ["por_disciplina", "Definir a quantidade de cada disciplina"]] as const).map(([v, r]) => (
                <label key={v} className="flex min-h-8 items-center gap-2"><input type="radio" name="dist" className="size-4 accent-caneta" checked={distribuicao === v} onChange={() => setDistribuicao(v)} />{r}</label>))}
            </fieldset>
          )}
          {porDisc ? (
            <div><p className="mb-2 text-sm font-semibold">Questões por disciplina</p>
              <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-2">{contagem?.disciplinas.map((d) => (
                <li key={d.id}><label className="flex items-center justify-between gap-3"><span>{d.nome} <span className="text-sm text-tinta2">(de {numero(d.n)})</span></span>
                  <input type="number" min={0} max={Math.min(200, d.n)} className="entrada !w-20" placeholder="0" value={porDisciplina[d.id] ?? ""} onChange={(e) => setPorDisciplina({ ...porDisciplina, [d.id]: e.target.value })} /></label></li>))}</ul>
              <p className="mt-2 text-sm font-semibold">Total: {plural(totalPedido, "questão", "questões")}</p></div>
          ) : (
            <Campo rotulo="Quantidade de questões" dica={modo === "aleatorio" ? "O sorteio reveza as disciplinas para variar o conteúdo." : undefined}>
              <input type="number" min={1} max={200} required className="entrada !w-28" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            </Campo>
          )}
        </div>
        <div className="space-y-4">
          <fieldset><legend className="mb-1 text-sm font-semibold">Cronômetro</legend>
            {Object.entries(CRONOMETROS).map(([v, r]) => <label key={v} className="flex min-h-8 items-center gap-2"><input type="radio" name="crono" className="size-4 accent-caneta" checked={crono === v} onChange={() => setCrono(v as Crono)} />{r}</label>)}
          </fieldset>
          {crono === "regressivo" && <Campo rotulo="Tempo limite em minutos" dica="Quando o tempo acaba, o simulado é corrigido com o que você marcou."><input type="number" min={1} max={600} className="entrada !w-28" placeholder={String(Math.max(1, Math.min(600, totalPedido * 3)))} value={limite} onChange={(e) => setLimite(e.target.value)} /></Campo>}
        </div>
      </div>
      {erro && <Aviso tom="errado">{erro}</Aviso>}
      <button className="botao botao-principal" disabled={pendente || (modo !== "revisao" && contagem?.total === 0) || (porDisc && totalPedido === 0)}>{pendente ? "Criando simulado…" : "Começar simulado"}</button>
    </form>
  );
}
