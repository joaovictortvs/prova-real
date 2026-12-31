/** Regras de conta sem dependência do Next.js, para poderem ser testadas direto. */
import { and, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { db, preferencias, recuperacoes, sessoes, tentativasAcesso, usuarios } from "@/db";
import { conferir, gerarHash, hashToken, novoToken } from "./senha";

export const DURACAO_SESSAO = 30 * 86_400_000;
const DURACAO_RECUPERACAO = 60 * 60_000;
const JANELA = 15 * 60_000;

export class ErroDeConta extends Error {}

/** Bloqueia depois de `limite` registros da mesma chave em 15 minutos. */
async function verificarLimite(chaves: [chave: string, limite: number][]) {
  const desde = new Date(Date.now() - JANELA);
  const linhas = await db.select({ chave: tentativasAcesso.chave, n: sql<number>`count(*)::int` }).from(tentativasAcesso)
    .where(and(inArray(tentativasAcesso.chave, chaves.map(([c]) => c)), gt(tentativasAcesso.em, desde))).groupBy(tentativasAcesso.chave);
  if (linhas.some((l) => l.n >= chaves.find(([c]) => c === l.chave)![1])) throw new ErroDeConta("Muitas tentativas seguidas. Espere 15 minutos e tente de novo.");
}
const registrarTentativa = async (chaves: string[]) => {
  await db.insert(tentativasAcesso).values(chaves.map((chave) => ({ chave })));
  await db.delete(tentativasAcesso).where(lt(tentativasAcesso.em, new Date(Date.now() - 4 * JANELA)));
};
const porEmail = async (email: string) => (await db.select().from(usuarios).where(sql`lower(${usuarios.email}) = lower(${email})`))[0];

export async function criarSessao(usuarioId: string) {
  const token = novoToken(), expiraEm = new Date(Date.now() + DURACAO_SESSAO);
  await db.delete(sessoes).where(lt(sessoes.expiraEm, new Date()));
  await db.insert(sessoes).values({ tokenHash: hashToken(token), usuarioId, expiraEm });
  return { token, expiraEm };
}
export async function lerSessao(token: string) {
  const [l] = await db.select({ id: usuarios.id, nome: usuarios.nome, email: usuarios.email, papel: usuarios.papel, preferencias })
    .from(sessoes).innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId)).innerJoin(preferencias, eq(preferencias.usuarioId, usuarios.id))
    .where(and(eq(sessoes.tokenHash, hashToken(token)), gt(sessoes.expiraEm, new Date())));
  return l ?? null;
}
export type UsuarioAtual = NonNullable<Awaited<ReturnType<typeof lerSessao>>>;
export const encerrarSessao = (token: string) => db.delete(sessoes).where(eq(sessoes.tokenHash, hashToken(token)));

export async function cadastrar(d: { nome: string; email: string; senha: string }, ip: string) {
  await verificarLimite([[`cadastro:${ip}`, 10]]);
  await registrarTentativa([`cadastro:${ip}`]);
  if (await porEmail(d.email)) throw new ErroDeConta("Já existe uma conta com este e-mail. Entre ou recupere o acesso.");
  const senhaHash = await gerarHash(d.senha);
  return db.transaction(async (tx) => {
    const [u] = await tx.insert(usuarios).values({ nome: d.nome, email: d.email, senhaHash }).onConflictDoNothing().returning({ id: usuarios.id });
    if (!u) throw new ErroDeConta("Já existe uma conta com este e-mail. Entre ou recupere o acesso.");
    await tx.insert(preferencias).values({ usuarioId: u.id });
    return u.id;
  });
}

let hashFalso: Promise<string> | undefined;
export async function autenticar(email: string, senha: string, ip: string) {
  const chaves = [`login:${email.toLowerCase()}`, `login-ip:${ip}`];
  await verificarLimite([[chaves[0]!, 8], [chaves[1]!, 40]]);
  const u = await porEmail(email);
  // Mesmo sem conta, calcula um hash: o tempo de resposta não revela quem é cadastrado.
  const ok = await conferir(senha, u?.senhaHash ?? (await (hashFalso ??= gerarHash("inexistente"))));
  if (!u || !ok) { await registrarTentativa(chaves); throw new ErroDeConta("E-mail ou senha incorretos."); }
  await db.delete(tentativasAcesso).where(eq(tentativasAcesso.chave, chaves[0]!));
  return u.id;
}

/** Devolve o token só quando a conta existe; quem chama nunca mostra a diferença. */
export async function pedirRecuperacao(email: string, ip: string) {
  const chaves = [`recuperar:${email.toLowerCase()}`, `recuperar-ip:${ip}`];
  await verificarLimite([[chaves[0]!, 3], [chaves[1]!, 20]]);
  await registrarTentativa(chaves);
  const u = await porEmail(email);
  if (!u) return null;
  const token = novoToken();
  await db.transaction(async (tx) => {
    await tx.delete(recuperacoes).where(eq(recuperacoes.usuarioId, u.id));
    await tx.insert(recuperacoes).values({ tokenHash: hashToken(token), usuarioId: u.id, expiraEm: new Date(Date.now() + DURACAO_RECUPERACAO) });
  });
  return { token, nome: u.nome, email: u.email };
}
export async function redefinirSenha(token: string, senha: string) {
  const senhaHash = await gerarHash(senha);
  return db.transaction(async (tx) => {
    const [r] = await tx.delete(recuperacoes).where(and(eq(recuperacoes.tokenHash, hashToken(token)), gt(recuperacoes.expiraEm, new Date()))).returning();
    if (!r) throw new ErroDeConta("Este link já foi usado ou venceu. Peça um novo.");
    await tx.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, r.usuarioId));
    await tx.delete(sessoes).where(eq(sessoes.usuarioId, r.usuarioId));
    return r.usuarioId;
  });
}
export async function confirmarSenha(usuarioId: string, senha: string) {
  const chave = `senha:${usuarioId}`;
  await verificarLimite([[chave, 8]]);
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));
  if (!u || !(await conferir(senha, u.senhaHash))) { await registrarTentativa([chave]); throw new ErroDeConta("A senha atual está incorreta."); }
}
export async function trocarSenha(usuarioId: string, atual: string, nova: string, tokenAtual: string) {
  await confirmarSenha(usuarioId, atual);
  const senhaHash = await gerarHash(nova);
  await db.transaction(async (tx) => {
    await tx.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, usuarioId));
    await tx.delete(sessoes).where(and(eq(sessoes.usuarioId, usuarioId), ne(sessoes.tokenHash, hashToken(tokenAtual))));
  });
}
export async function excluirConta(usuarioId: string, senha: string) {
  await confirmarSenha(usuarioId, senha);
  await db.delete(usuarios).where(eq(usuarios.id, usuarioId));
}
