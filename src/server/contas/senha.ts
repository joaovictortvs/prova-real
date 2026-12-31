import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// Parâmetros gravados junto do hash para que possam ser reforçados no futuro.
const N = 2 ** 16, R = 8, P = 1;
const derivar = (senha: string, sal: Buffer, o: ScryptOptions) =>
  new Promise<Buffer>((ok, falha) => scrypt(senha.normalize("NFKC"), sal, 32, { ...o, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? falha(e) : ok(k))));

export async function gerarHash(senha: string) {
  const sal = randomBytes(16);
  return ["scrypt", N, R, P, sal.toString("base64"), (await derivar(senha, sal, { N, r: R, p: P })).toString("base64")].join("$");
}
export async function conferir(senha: string, hash: string) {
  const [, n, r, p, sal, esperado] = hash.split("$");
  if (!sal || !esperado) return false;
  const alvo = Buffer.from(esperado, "base64");
  const k = await derivar(senha, Buffer.from(sal, "base64"), { N: Number(n), r: Number(r), p: Number(p) });
  return k.length === alvo.length && timingSafeEqual(k, alvo);
}
export const novoToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
