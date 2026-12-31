"use client";
import type { CampoLista, Filtros } from "@/lib/filtros";
import { CATEGORIAS, DIFICULDADES, SITUACOES, TIPOS } from "@/lib/rotulos";
import type { Opcao, Opcoes } from "@/server/estudo/questoes";
import { Multi } from "./multi";
import { Campo } from "./ui";

const NUMERICOS = new Set<CampoLista>(["banca", "orgao", "municipio", "concurso", "prova", "cargo", "disciplina", "assunto"]);

/** Campos de filtro, sem envio: quem usa decide se vai para a URL ou para um simulado. */
export function CamposFiltro({ opcoes, valor, aoMudar, incluirDesatualizadas = false }: { opcoes: Opcoes; valor: Filtros; aoMudar: (f: Filtros) => void; incluirDesatualizadas?: boolean }) {
  const lista = (c: CampoLista) => (valor[c] ?? []).map(String);
  // Opções dependentes: só órgãos das categorias escolhidas, assuntos das disciplinas escolhidas etc.
  const dentro = (os: Opcao[], ...pais: string[][]) => os.filter((o) => pais.every((p) => !p.length || p.includes(o.pai ?? "")));
  const orgaos = dentro(opcoes.orgao, lista("categoria"));
  const concursos = dentro(opcoes.concurso, lista("orgao").length ? lista("orgao") : lista("categoria").length ? orgaos.map((o) => o.valor).concat("-") : []);
  const provas = dentro(opcoes.prova, lista("concurso").length ? lista("concurso") : lista("orgao").length || lista("categoria").length ? concursos.map((c) => c.valor).concat("-") : []);
  const contagens = new Map(opcoes.categoria.map((c) => [c.valor, c.n]));
  const fixas = (r: Record<string, string>, n?: Map<string, number>): Opcao[] => Object.entries(r).map(([v, rotulo]) => ({ valor: v, rotulo, n: n?.get(v) ?? 0 }));

  const multi = (c: CampoLista, rotulo: string, os: Opcao[], vazio?: string) => (
    <Multi rotulo={rotulo} opcoes={os} valor={lista(c)} vazio={vazio} aoMudar={(v) => aoMudar({ ...valor, [c]: v.length ? (NUMERICOS.has(c) ? v.map(Number) : v) : undefined })} />
  );
  const ano = (c: "anoDe" | "anoAte", rotulo: string) => {
    const [de, ate] = opcoes.anos;
    return (
      <Campo rotulo={rotulo}>
        <select className="entrada !px-1.5" value={valor[c] ?? ""} onChange={(e) => aoMudar({ ...valor, [c]: e.target.value ? Number(e.target.value) : undefined })}>
          <option value="">Todos</option>
          {[...new Set([...Array.from({ length: Math.max(ate, new Date().getFullYear()) - Math.min(de, 2010) + 1 }, (_, i) => Math.max(ate, new Date().getFullYear()) - i), ...(valor[c] ? [valor[c]] : [])])].sort((a, b) => b - a).map((a) => <option key={a}>{a}</option>)}
        </select>
      </Campo>
    );
  };
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {multi("disciplina", "Disciplina", opcoes.disciplina, "Todas")}
        {multi("assunto", "Assunto", dentro(opcoes.assunto, lista("disciplina")))}
        {multi("banca", "Banca", opcoes.banca, "Todas")}
        {multi("categoria", "Área do concurso", fixas(CATEGORIAS, contagens), "Todas")}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {multi("orgao", "Órgão", orgaos)}
        {multi("uf", "Estado", opcoes.uf, "Brasil inteiro")}
        {multi("municipio", "Município", dentro(opcoes.municipio, lista("uf")))}
        <div className="grid grid-cols-2 gap-3">{ano("anoDe", "Ano, de")}{ano("anoAte", "Ano, até")}</div>
      </div>
        <details open={["concurso", "prova", "cargo", "tipo", "dificuldade"].some((c) => lista(c as CampoLista).length) || !!valor.situacao || !!valor.comComentario || undefined}>
          <summary className="w-fit font-semibold text-caneta">Mais filtros</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {multi("concurso", "Concurso", concursos)}
            {multi("prova", "Prova", provas, "Todas")}
            {multi("cargo", "Cargo", opcoes.cargo)}
            <Campo rotulo="Situação">
              <select className="entrada" value={valor.situacao ?? "todas"} onChange={(e) => aoMudar({ ...valor, situacao: e.target.value === "todas" ? undefined : (e.target.value as Filtros["situacao"]) })}>
                {Object.entries(SITUACOES).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </Campo>
            {(["tipo", "dificuldade"] as const).map((c) => (
              <fieldset key={c}>
                <legend className="mb-1 text-sm font-semibold">{c === "tipo" ? "Tipo de questão" : "Dificuldade"}</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {Object.entries(c === "tipo" ? TIPOS : DIFICULDADES).map(([v, r]) => (
                    <label key={v} className="flex min-h-8 items-center gap-2"><input type="checkbox" className="size-4 accent-caneta" checked={lista(c).includes(v)}
                      onChange={(e) => { const n = e.target.checked ? [...lista(c), v] : lista(c).filter((x) => x !== v); aoMudar({ ...valor, [c]: n.length ? n : undefined }); }} />{r}</label>
                  ))}
                </div>
                {c === "dificuldade" && <p className="text-sm text-tinta2">Aparece após 20 respostas à questão ou quando a fonte informa.</p>}
              </fieldset>
            ))}
            <div className="space-y-1 sm:col-span-2">
              <label className="flex min-h-8 items-center gap-2"><input type="checkbox" className="size-4 accent-caneta" checked={!!valor.comComentario} onChange={(e) => aoMudar({ ...valor, comComentario: e.target.checked || undefined })} />Só questões com comentário</label>
              <label className="flex min-h-8 items-center gap-2"><input type="checkbox" className="size-4 accent-caneta" checked={valor.desatualizadas ? valor.desatualizadas === "sim" : incluirDesatualizadas} onChange={(e) => aoMudar({ ...valor, desatualizadas: e.target.checked ? "sim" : "nao" })} />Incluir questões desatualizadas</label>
            </div>
          </div>
        </details>
    </div>
  );
}
