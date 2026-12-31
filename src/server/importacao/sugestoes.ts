import { asc, ne } from "drizzle-orm";
import { assuntos, bancas, db, disciplinas, estados } from "@/db";
import { SEM_ASSUNTO } from "@/lib/rotulos";

export async function sugestoes() {
  const [b, d, a, e] = await Promise.all([
    db.select({ n: bancas.sigla }).from(bancas).orderBy(asc(bancas.sigla)), db.select({ n: disciplinas.nome }).from(disciplinas).orderBy(asc(disciplinas.nome)),
    db.selectDistinct({ n: assuntos.nome }).from(assuntos).where(ne(assuntos.nome, SEM_ASSUNTO)).orderBy(asc(assuntos.nome)), db.select().from(estados).orderBy(asc(estados.nome)),
  ]);
  return { bancas: b.map((x) => x.n), disciplinas: d.map((x) => x.n), assuntos: a.map((x) => x.n), estados: e.map((x): [string, string] => [x.uf, x.nome]) };
}
