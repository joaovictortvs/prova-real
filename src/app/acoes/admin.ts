"use server";
import { revalidatePath } from "next/cache";
import { db, importacoes } from "@/db";
import { exigirAdmin } from "@/server/contas/sessao";
import { limparCacheDeOpcoes } from "@/server/estudo/questoes";
import { mensagens, questaoSchema } from "@/server/importacao/formato";
import { editarQuestao, ErroDeArquivo, importar, lerArquivo, type ResultadoImportacao } from "@/server/importacao/servico";
import type { Estado } from "./contas";

export type EstadoImportacao = { erro?: string; simulado?: boolean; resultado?: ResultadoImportacao };

export async function importarArquivo(fd: FormData, simular: boolean): Promise<EstadoImportacao> {
  const u = await exigirAdmin();
  const arquivo = fd.get("arquivo");
  if (!(arquivo instanceof File) || !arquivo.size) return { erro: "Escolha um arquivo .json ou .csv." };
  if (arquivo.size > 19 * 1024 * 1024) return { erro: "O arquivo passa de 19 MB. Divida em partes ou use o comando npm run importar." };
  try {
    const resultado = await importar(lerArquivo(arquivo.name, await arquivo.text()), { simular });
    if (!simular) {
      await db.insert(importacoes).values({ usuarioId: u.id, arquivo: arquivo.name, ...resultado });
      limparCacheDeOpcoes();
      revalidatePath("/admin");
    }
    return { simulado: simular, resultado };
  } catch (e) {
    if (e instanceof ErroDeArquivo) return { erro: e.message };
    throw e;
  }
}

const texto = (fd: FormData, k: string) => { const v = fd.get(k); return typeof v === "string" && v.trim() ? v.replace(/\r\n/g, "\n").trim() : null; };
const lerQuestao = (fd: FormData) => {
  const tipo = texto(fd, "tipo");
  return {
    numero: texto(fd, "numero") ?? 1, tipo, textoApoio: texto(fd, "textoApoio"), enunciado: texto(fd, "enunciado") ?? "",
    alternativas: tipo === "certo_errado" ? {} : Object.fromEntries(["A", "B", "C", "D", "E"].flatMap((l) => (texto(fd, `alt${l}`) ? [[l, texto(fd, `alt${l}`)]] : []))),
    gabarito: texto(fd, "gabarito"), anulada: fd.get("anulada") === "on", desatualizada: fd.get("desatualizada") === "on", alerta: texto(fd, "alerta"),
    disciplina: texto(fd, "disciplina") ?? "", assunto: texto(fd, "assunto"), subassunto: texto(fd, "subassunto"), classificacao: "manual" as const,
    dificuldade: texto(fd, "dificuldade"), comentario: texto(fd, "comentario"), comentarioFonte: texto(fd, "comentarioFonte"),
  };
};

export async function salvarQuestao(id: number, _: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const q = questaoSchema.safeParse(lerQuestao(fd));
  if (!q.success) return { erro: mensagens(q.error) };
  try { await editarQuestao(id, q.data); } catch (e) { if (e instanceof ErroDeArquivo) return { erro: e.message }; throw e; }
  limparCacheDeOpcoes();
  revalidatePath(`/questoes/${id}`);
  return { ok: "Questão salva." };
}

/** Cadastro manual: usa o mesmo caminho da importação, com as mesmas validações. */
export async function cadastrarQuestao(_: Estado, fd: FormData): Promise<Estado> {
  await exigirAdmin();
  const r = await importar([{
    fonte: { nome: texto(fd, "fonte") ?? "", url: texto(fd, "fonteUrl") },
    concurso: { nome: texto(fd, "concurso") ?? "", ano: texto(fd, "ano"), banca: texto(fd, "banca") ?? "", orgao: { nome: texto(fd, "orgao") ?? "", categoria: texto(fd, "categoria"), esfera: texto(fd, "esfera"), uf: texto(fd, "uf"), municipio: texto(fd, "municipio") } },
    prova: { nome: texto(fd, "prova") ?? "", cargo: texto(fd, "cargo") },
    questoes: [lerQuestao(fd)],
  }]);
  if (r.erros.length) return { erro: r.erros.map((e) => e.mensagem).join("; ") };
  limparCacheDeOpcoes();
  revalidatePath("/admin");
  if (fd.get("depois") === "outra") return { ok: r.criadas ? "Questão cadastrada. Os dados da prova foram mantidos para a próxima." : "Já existia uma questão com esse número nesta prova. Ela foi atualizada." };
  return { destino: "/admin/questoes" };
}
