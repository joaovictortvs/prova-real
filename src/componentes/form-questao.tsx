"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Estado } from "@/app/acoes/contas";
import { CATEGORIAS, DIFICULDADES, TIPOS } from "@/lib/rotulos";
import { Aviso, Campo } from "./ui";

export type DadosQuestao = {
  tipo: "multipla_escolha" | "certo_errado"; textoApoio: string | null; enunciado: string; alternativas: Record<string, string>; gabarito: string | null; anulada: boolean; desatualizada: boolean;
  alerta: string | null; disciplina: string; assunto: string; subassunto: string | null; dificuldade: string | null; comentario: string | null; comentarioFonte: string | null;
};
type Sugestoes = { bancas: string[]; disciplinas: string[]; assuntos: string[]; estados: [string, string][] };

export function FormQuestao({ acao, questao, sugestoes, nova }: { acao: (e: Estado, fd: FormData) => Promise<Estado>; questao?: DadosQuestao; sugestoes: Sugestoes; nova?: boolean }) {
  const [estado, setEstado] = useState<Estado>({});
  const [enviando, setEnviando] = useState(false);
  const [tipo, setTipo] = useState(questao?.tipo ?? "multipla_escolha");
  const [versao, setVersao] = useState(0);
  const router = useRouter();
  // Enviado à mão para não perder o que foi digitado quando há erro de validação.
  const enviar = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, e.nativeEvent.submitter);
    setEnviando(true);
    try {
      const r = await acao({}, fd);
      if (r.destino) { router.push(r.destino); return; }
      setEstado(r);
      if (r.ok && nova) setVersao((v) => v + 1);
    } catch {
      setEstado({ erro: "Não foi possível salvar. Verifique a conexão e tente de novo." });
    } finally { setEnviando(false); }
  };
  const t = (nome: string, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, dica?: string) => <Campo rotulo={rotulo} dica={dica}><input name={nome} className="entrada" {...extra} /></Campo>;
  const letras = tipo === "certo_errado" ? [["C", "Certo"], ["E", "Errado"]] : ["A", "B", "C", "D", "E"].map((l) => [l, l]);
  const lista = (id: string, v: string[]) => <datalist id={id}>{v.map((x) => <option key={x} value={x} />)}</datalist>;
  return (
    <form onSubmit={enviar} className="space-y-5">
      {lista("bancas", sugestoes.bancas)}{lista("disciplinas", sugestoes.disciplinas)}{lista("assuntos", sugestoes.assuntos)}
      {nova && (
        <fieldset className="painel grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3"><legend className="sr-only">Prova de origem</legend>
          <h2 className="font-bold sm:col-span-2 lg:col-span-3">Prova de origem</h2>
          {t("fonte", "Fonte", { required: true, placeholder: "Exemplo: site oficial da banca" })}{t("fonteUrl", "Link da fonte", { type: "url" })}{t("banca", "Banca", { required: true, list: "bancas" })}
          {t("concurso", "Concurso", { required: true })}{t("ano", "Ano", { required: true, type: "number", min: 1980, max: 2100 })}{t("prova", "Prova", { required: true })}
          {t("cargo", "Cargo")}{t("orgao", "Órgão", { required: true })}
          <Campo rotulo="Área do concurso"><select name="categoria" className="entrada">{Object.entries(CATEGORIAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></Campo>
          <Campo rotulo="Esfera"><select name="esfera" className="entrada"><option value="federal">Federal</option><option value="estadual">Estadual</option><option value="municipal">Municipal</option></select></Campo>
          <Campo rotulo="Estado"><select name="uf" className="entrada"><option value="">Nacional</option>{sugestoes.estados.map(([uf, n]) => <option key={uf} value={uf}>{n}</option>)}</select></Campo>
          {t("municipio", "Município")}
        </fieldset>
      )}
      <fieldset key={versao} className="painel space-y-4 p-5"><legend className="sr-only">Questão</legend>
        <h2 className="font-bold">Questão</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {nova && t("numero", "Número na prova", { required: true, type: "number", min: 1 })}
          <Campo rotulo="Tipo"><select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)} className="entrada">{Object.entries(TIPOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></Campo>
          <Campo rotulo="Gabarito"><select name="gabarito" defaultValue={questao?.gabarito ?? ""} className="entrada"><option value="">Escolha</option>{letras.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></Campo>
          <Campo rotulo="Dificuldade"><select name="dificuldade" defaultValue={questao?.dificuldade ?? ""} className="entrada"><option value="">Não informada</option>{Object.entries(DIFICULDADES).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></Campo>
        </div>
        <Campo rotulo="Texto de apoio"><textarea name="textoApoio" rows={3} defaultValue={questao?.textoApoio ?? ""} className="entrada" /></Campo>
        <Campo rotulo="Enunciado"><textarea name="enunciado" required rows={6} defaultValue={questao?.enunciado} className="entrada" /></Campo>
        {tipo === "multipla_escolha" && ["A", "B", "C", "D", "E"].map((l) => <Campo key={l} rotulo={`Alternativa ${l}`}><textarea name={`alt${l}`} rows={2} required={l < "C"} defaultValue={questao?.alternativas[l]} className="entrada" /></Campo>)}
        <div className="grid gap-4 sm:grid-cols-3">
          {t("disciplina", "Disciplina", { required: true, list: "disciplinas", defaultValue: questao?.disciplina })}{t("assunto", "Assunto", { list: "assuntos", defaultValue: questao?.assunto })}{t("subassunto", "Subassunto", { list: "assuntos", defaultValue: questao?.subassunto ?? "" })}
        </div>
        <Campo rotulo="Comentário"><textarea name="comentario" rows={4} defaultValue={questao?.comentario ?? ""} className="entrada" /></Campo>
        <div className="grid gap-4 sm:grid-cols-2">{t("comentarioFonte", "Autoria do comentário", { defaultValue: questao?.comentarioFonte ?? "" })}{t("alerta", "Aviso exibido com a questão", { defaultValue: questao?.alerta ?? "" }, "Exemplo: mudança na lei após a prova.")}</div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <label className="flex items-center gap-2"><input type="checkbox" name="anulada" defaultChecked={questao?.anulada} className="size-4 accent-caneta" />Anulada pela banca</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="desatualizada" defaultChecked={questao?.desatualizada} className="size-4 accent-caneta" />Desatualizada</label>
        </div>
      </fieldset>
      {estado.erro && <Aviso tom="errado">{estado.erro}</Aviso>}{estado.ok && <Aviso tom="certo">{estado.ok}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <button className="botao botao-principal" disabled={enviando}>{enviando ? "Salvando…" : nova ? "Cadastrar questão" : "Salvar questão"}</button>
        {nova && <button name="depois" value="outra" className="botao botao-neutro" disabled={enviando}>Cadastrar e continuar na mesma prova</button>}
      </div>
    </form>
  );
}
