"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, preferencias, usuarios } from "@/db";
import { exigirUsuario } from "@/server/contas/sessao";
import type { Estado } from "./contas";

const inteiro = (min: number, max: number, nome: string) => z.coerce.number({ error: `${nome}: digite um número.` }).int().min(min, `${nome}: o mínimo é ${min}.`).max(max, `${nome}: o máximo é ${max}.`);
const schema = z.object({
  nome: z.string().trim().min(2, "Digite seu nome.").max(120), concursoAlvo: z.string().trim().max(120).transform((v) => v || null),
  tema: z.enum(["sistema", "claro", "escuro"]), cronometro: z.enum(["nenhum", "progressivo", "regressivo"]),
  metaDiaria: inteiro(1, 500, "Meta diária"), questoesPorPagina: inteiro(1, 50, "Questões por página"), questoesPorSimulado: inteiro(1, 200, "Questões por simulado"),
  ocultarDesatualizadas: z.literal("on").optional().transform(Boolean),
});
export async function salvarPreferencias(_: Estado, fd: FormData): Promise<Estado> {
  const u = await exigirUsuario();
  const d = schema.safeParse(Object.fromEntries(fd));
  if (!d.success) return { erro: d.error.issues[0]!.message };
  const { nome, ...prefs } = d.data;
  await db.transaction(async (tx) => {
    await tx.update(usuarios).set({ nome }).where(eq(usuarios.id, u.id));
    await tx.update(preferencias).set(prefs).where(eq(preferencias.usuarioId, u.id));
  });
  revalidatePath("/", "layout");
  return { ok: "Alterações salvas." };
}
