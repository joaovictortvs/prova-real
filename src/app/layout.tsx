import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { usuarioAtual } from "@/server/contas/sessao";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Prova Real", template: "%s | Prova Real" },
  description: "Resolva questões de provas anteriores, monte simulados e revise o que você ainda erra.",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f2f4f8" }, { media: "(prefers-color-scheme: dark)", color: "#121622" }] };

export default async function Raiz({ children }: { children: ReactNode }) {
  const u = await usuarioAtual();
  return <html lang="pt-BR" data-tema={u?.preferencias.tema ?? "sistema"}><body>{children}</body></html>;
}
