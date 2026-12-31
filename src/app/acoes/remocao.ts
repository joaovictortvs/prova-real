"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin, ipDoCliente } from "@/server/contas/sessao";
import { limparCacheDeOpcoes } from "@/server/estudo/questoes";
import { ErroDePedido, mudarRetirada, registrarPedido, resolverPedido } from "@/server/remocao";
import type { Estado } from "./contas";

const pedido = z.object({
  nome: z.string().trim().min(2, "Informe seu nome ou o da instituição.").max(200),
  email: z.string().trim().max(254).pipe(z.email("Digite um e-mail válido, como nome@exemplo.com.")),
  questoes: z.string().trim().min(1, "Informe os códigos ou o link das questões.").max(2000, "Use no máximo 2.000 caracteres nas questões."),
  motivo: z.string().trim().min(10, "Explique o motivo em pelo menos 10 caracteres.").max(4000, "Use no máximo 4.000 caracteres no motivo."),
});
export async function pedirRemocao(_: Estado, fd: FormData): Promise<Estado> {
  const bruto = Object.fromEntries([...fd].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const d = pedido.safeParse(bruto);
  if (!d.success) return { erro: d.error.issues[0]!.message, valores: bruto };
  try {
    return { ok: `Pedido ${await registrarPedido(d.data, await ipDoCliente())} registrado. A resposta vai para ${d.data.email}.` };
  } catch (e) { if (e instanceof ErroDePedido) return { erro: e.message, valores: bruto }; throw e; }
}
const id = z.number().int().positive();
export async function concluirPedido(n: number): Promise<void> { await exigirAdmin(); await resolverPedido(id.parse(n)); revalidatePath("/admin"); }
export async function alternarRetirada(n: number, retirar: boolean): Promise<void> {
  await exigirAdmin();
  await mudarRetirada(id.parse(n), z.boolean().parse(retirar));
  limparCacheDeOpcoes();
  revalidatePath(`/admin/questoes/${n}`); revalidatePath("/questoes");
}
