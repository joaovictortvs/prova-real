import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as s from "@/db";
import { db, type Tx } from "@/db";
import { SEM_ASSUNTO } from "@/lib/rotulos";
import { csvParaLotes } from "./csv";
import { loteSchema, mensagens, questaoSchema, type Lote, type QuestaoImportada } from "./formato";

export type ResultadoImportacao = { criadas: number; atualizadas: number; inalteradas: number; erros: { local: string; mensagem: string }[] };

/** Erro de conteúdo do arquivo: a mensagem pode ser mostrada a quem enviou. */
export class ErroDeArquivo extends Error {}

export function lerArquivo(nome: string, conteudo: string): unknown[] {
  try {
    if (/\.csv$/i.test(nome)) return csvParaLotes(conteudo);
    if (/\.json$/i.test(nome)) return [JSON.parse(conteudo.replace(/^\uFEFF/, ""))].flat();
  } catch (e) {
    throw new ErroDeArquivo(`Não foi possível ler ${nome}: ${(e as Error).message}`);
  }
  throw new ErroDeArquivo("Formato não aceito. Envie um arquivo .json ou .csv.");
}

class Desfazer extends Error {}

/**
 * Importa lotes de forma idempotente: a questão é identificada por prova e número,
 * então reenviar o arquivo atualiza em vez de duplicar. Com simular = true, tudo é
 * executado e desfeito no fim, o que dá um resultado exato sem gravar nada.
 */
export async function importar(brutos: unknown[], op: { simular?: boolean } = {}): Promise<ResultadoImportacao> {
  const r: ResultadoImportacao = { criadas: 0, atualizadas: 0, inalteradas: 0, erros: [] };
  try {
    await db.transaction(async (tx) => {
      // Duas importações simultâneas disputariam o mesmo catálogo.
      await tx.execute(sql`select pg_advisory_xact_lock(727001)`);
      const cat = new Catalogo(tx);
      for (const [i, bruto] of brutos.entries()) {
        const lote = loteSchema.safeParse(bruto);
        if (!lote.success) { r.erros.push({ local: `Lote ${i + 1}`, mensagem: mensagens(lote.error) }); continue; }
        await importarLote(tx, cat, lote.data, r);
      }
      if (op.simular) throw new Desfazer();
    });
  } catch (e) {
    if (!(e instanceof Desfazer)) throw e;
  }
  return r;
}

async function importarLote(tx: Tx, cat: Catalogo, lote: Lote, r: ResultadoImportacao) {
  const validas = new Map<number, QuestaoImportada>();
  lote.questoes.forEach((q, i) => {
    const v = questaoSchema.safeParse(q);
    const numero = (q as { numero?: unknown } | null)?.numero;
    const local = `${lote.prova.nome}, questão ${numero ?? `na posição ${i + 1}`}`;
    if (!v.success) r.erros.push({ local, mensagem: mensagens(v.error) });
    else if (validas.has(v.data.numero)) r.erros.push({ local, mensagem: "número repetido na mesma prova" });
    else validas.set(v.data.numero, v.data);
  });
  if (!validas.size) return;

  const provaId = await cat.prova(lote);
  const existentes = await tx.select().from(s.questoes).where(eq(s.questoes.provaId, provaId));
  const porNumero = new Map(existentes.map((q) => [q.numero, q]));
  const alts = existentes.length ? await tx.select().from(s.alternativas).where(inArray(s.alternativas.questaoId, existentes.map((q) => q.id))).orderBy(s.alternativas.letra) : [];

  for (const q of validas.values()) {
    const antiga = porNumero.get(q.numero);
    // Correção feita na administração prevalece sobre a classificação automática.
    const manter = antiga?.classificacao === "manual" && q.classificacao === "automatica";
    const disciplinaId = manter ? antiga.disciplinaId : await cat.disciplina(q.disciplina);
    const assuntoId = manter ? antiga.assuntoId : await cat.assunto(disciplinaId, null, q.assunto ?? SEM_ASSUNTO);
    const subassuntoId = manter ? antiga.subassuntoId : q.subassunto ? await cat.assunto(disciplinaId, assuntoId, q.subassunto) : null;
    const dados = {
      tipo: q.tipo, textoApoio: q.textoApoio, enunciado: q.enunciado, gabarito: q.anulada ? null : q.gabarito, anulada: q.anulada,
      desatualizada: q.desatualizada, alerta: q.alerta, disciplinaId, assuntoId, subassuntoId,
      classificacao: manter ? ("manual" as const) : q.classificacao, dificuldade: q.dificuldade, comentario: q.comentario, comentarioFonte: q.comentarioFonte,
    };
    const novasAlts = Object.entries(q.alternativas).map(([letra, texto]) => ({ letra, texto }));

    if (!antiga) {
      const [nova] = await tx.insert(s.questoes).values({ provaId, numero: q.numero, ...dados }).returning({ id: s.questoes.id });
      if (novasAlts.length) await tx.insert(s.alternativas).values(novasAlts.map((a) => ({ questaoId: nova!.id, ...a })));
      r.criadas++;
      continue;
    }
    const antigasAlts = alts.filter((a) => a.questaoId === antiga.id).map(({ letra, texto }) => ({ letra, texto }));
    const mudouAlts = JSON.stringify(antigasAlts) !== JSON.stringify(novasAlts);
    const mudou = mudouAlts || Object.entries(dados).some(([k, v]) => antiga[k as keyof typeof antiga] !== v);
    if (!mudou) { r.inalteradas++; continue; }
    await tx.update(s.questoes).set({ ...dados, atualizadaEm: new Date() }).where(eq(s.questoes.id, antiga.id));
    if (mudouAlts) {
      await tx.delete(s.alternativas).where(eq(s.alternativas.questaoId, antiga.id));
      if (novasAlts.length) await tx.insert(s.alternativas).values(novasAlts.map((a) => ({ questaoId: antiga.id, ...a })));
    }
    if (dados.gabarito !== antiga.gabarito) await recorrigir(tx, antiga.id);
    r.atualizadas++;
  }
}

/** Gabarito mudou ou a questão foi anulada: refaz a correção das respostas já dadas. */
export async function recorrigir(tx: Tx, questaoId: number) {
  await tx.execute(sql`update respostas r set correta = case when q.anulada then null else r.letra = q.gabarito end from questoes q where q.id = r.questao_id and q.id = ${questaoId}`);
  await tx.execute(sql`update questoes q set (total_respostas, total_acertos) = (select count(correta), count(*) filter (where correta) from respostas where questao_id = q.id) where q.id = ${questaoId}`);
}

/** Localiza ou cria os registros de apoio, lembrando os que já foram resolvidos. */
export class Catalogo {
  private memo = new Map<string, number>();
  constructor(private tx: Tx) {}

  private async lembrar(chave: unknown[], buscar: () => Promise<{ id: number }[]>, criar: () => Promise<{ id: number }[]>) {
    const k = JSON.stringify(chave);
    let id = this.memo.get(k);
    if (id === undefined) { id = ((await buscar())[0] ?? (await criar())[0])!.id; this.memo.set(k, id); }
    return id;
  }
  private porNome(t: typeof s.disciplinas | typeof s.cargos, nome: string) {
    return this.lembrar([t === s.cargos ? "cargo" : "disciplina", nome.toLowerCase()],
      () => this.tx.select({ id: t.id }).from(t).where(sql`lower(${t.nome}) = lower(${nome})`),
      () => this.tx.insert(t).values({ nome }).returning({ id: t.id }));
  }
  disciplina(nome: string) { return this.porNome(s.disciplinas, nome); }
  assunto(disciplinaId: number, paiId: number | null, nome: string) {
    const a = s.assuntos;
    return this.lembrar(["assunto", disciplinaId, paiId, nome.toLowerCase()],
      () => this.tx.select({ id: a.id }).from(a).where(and(eq(a.disciplinaId, disciplinaId), paiId ? eq(a.paiId, paiId) : isNull(a.paiId), sql`lower(${a.nome}) = lower(${nome})`)),
      () => this.tx.insert(a).values({ nome, disciplinaId, paiId }).returning({ id: a.id }));
  }
  async prova({ fonte, concurso: c, prova: p }: Lote) {
    const { tx } = this;
    const fonteId = await this.lembrar(["fonte", fonte.nome],
      () => tx.select({ id: s.fontes.id }).from(s.fontes).where(eq(s.fontes.nome, fonte.nome)),
      () => tx.insert(s.fontes).values(fonte).returning({ id: s.fontes.id }));
    const bancaId = await this.lembrar(["banca", c.banca.toLowerCase()],
      () => tx.select({ id: s.bancas.id }).from(s.bancas).where(sql`lower(${s.bancas.sigla}) = lower(${c.banca})`),
      () => tx.insert(s.bancas).values({ sigla: c.banca }).returning({ id: s.bancas.id }));
    const o = c.orgao;
    const municipioId = o.municipio && o.uf ? await this.lembrar(["municipio", o.uf, o.municipio.toLowerCase()],
      () => tx.select({ id: s.municipios.id }).from(s.municipios).where(and(eq(s.municipios.uf, o.uf!), sql`lower(${s.municipios.nome}) = lower(${o.municipio})`)),
      () => tx.insert(s.municipios).values({ nome: o.municipio!, uf: o.uf! }).returning({ id: s.municipios.id })) : null;
    const orgaoId = await this.lembrar(["orgao", o.nome.toLowerCase(), o.uf, municipioId],
      () => tx.select({ id: s.orgaos.id }).from(s.orgaos).where(and(sql`lower(${s.orgaos.nome}) = lower(${o.nome})`, sql`${s.orgaos.uf} is not distinct from ${o.uf ?? null}`, sql`${s.orgaos.municipioId} is not distinct from ${municipioId}`)),
      () => tx.insert(s.orgaos).values({ nome: o.nome, sigla: o.sigla, categoria: o.categoria, esfera: o.esfera, uf: o.uf ?? null, municipioId }).returning({ id: s.orgaos.id }));
    const concursoId = await this.lembrar(["concurso", orgaoId, bancaId, c.nome, c.ano],
      () => tx.select({ id: s.concursos.id }).from(s.concursos).where(and(eq(s.concursos.orgaoId, orgaoId), eq(s.concursos.bancaId, bancaId), eq(s.concursos.nome, c.nome), eq(s.concursos.ano, c.ano))),
      () => tx.insert(s.concursos).values({ nome: c.nome, ano: c.ano, editalUrl: c.editalUrl ?? null, orgaoId, bancaId }).returning({ id: s.concursos.id }));
    const cargoId = p.cargo ? await this.porNome(s.cargos, p.cargo) : null;
    const dados = { cargoId, fonteId, ano: p.ano ?? c.ano, dataAplicacao: p.dataAplicacao ?? null, nivel: p.nivel ?? null, gabaritoStatus: p.gabaritoStatus ?? null, urlProva: p.urlProva ?? null, urlGabarito: p.urlGabarito ?? null };
    const [linha] = await tx.insert(s.provas).values({ concursoId, nome: p.nome, ...dados })
      .onConflictDoUpdate({ target: [s.provas.concursoId, s.provas.nome], set: dados }).returning({ id: s.provas.id });
    return linha!.id;
  }
}

/** Edição feita na administração. Marca a classificação como manual. */
export async function editarQuestao(id: number, q: Omit<QuestaoImportada, "numero" | "classificacao">) {
  await db.transaction(async (tx) => {
    const [antiga] = await tx.select().from(s.questoes).where(eq(s.questoes.id, id)).for("update");
    if (!antiga) throw new ErroDeArquivo("Questão não encontrada.");
    const cat = new Catalogo(tx);
    const disciplinaId = await cat.disciplina(q.disciplina);
    const assuntoId = await cat.assunto(disciplinaId, null, q.assunto ?? SEM_ASSUNTO);
    const subassuntoId = q.subassunto ? await cat.assunto(disciplinaId, assuntoId, q.subassunto) : null;
    const gabarito = q.anulada ? null : q.gabarito;
    const reclassificada = disciplinaId !== antiga.disciplinaId || assuntoId !== antiga.assuntoId || subassuntoId !== antiga.subassuntoId;
    await tx.update(s.questoes).set({
      tipo: q.tipo, textoApoio: q.textoApoio, enunciado: q.enunciado, gabarito, anulada: q.anulada, desatualizada: q.desatualizada, alerta: q.alerta,
      disciplinaId, assuntoId, subassuntoId, classificacao: reclassificada ? "manual" : antiga.classificacao, dificuldade: q.dificuldade,
      comentario: q.comentario, comentarioFonte: q.comentarioFonte, atualizadaEm: new Date(),
    }).where(eq(s.questoes.id, id));
    await tx.delete(s.alternativas).where(eq(s.alternativas.questaoId, id));
    const alts = Object.entries(q.alternativas).map(([letra, texto]) => ({ questaoId: id, letra, texto }));
    if (alts.length) await tx.insert(s.alternativas).values(alts);
    if (gabarito !== antiga.gabarito) await recorrigir(tx, id);
  });
}
