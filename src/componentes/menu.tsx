"use client";
import { BarChart3, BookOpenCheck, ClipboardList, History, LayoutDashboard, Library, Menu as Icone, Settings, Upload, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { sair } from "@/app/acoes/contas";
import { Marca } from "./ui";

const ITENS: [string, string, LucideIcon][] = [
  ["/painel", "Painel", LayoutDashboard], ["/questoes", "Questões", Library], ["/simulados", "Simulados", ClipboardList],
  ["/revisao", "Meu Banco de Revisão", BookOpenCheck], ["/desempenho", "Desempenho", BarChart3], ["/historico", "Histórico", History], ["/configuracoes", "Configurações", Settings],
];

export function Menu({ nome, admin, vencidas }: { nome: string; admin: boolean; vencidas: number }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const itens = admin ? [...ITENS, ["/admin", "Administração", Upload] as (typeof ITENS)[number]] : ITENS;
  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-linha bg-papel px-4 py-2.5 lg:hidden">
        <Link href="/painel"><Marca /></Link>
        <button className="botao botao-neutro !px-3" onClick={() => setAberto(!aberto)} aria-expanded={aberto} aria-controls="menu">{aberto ? <X size={18} /> : <Icone size={18} />} Menu</button>
      </div>
      <aside id="menu" className={`${aberto ? "flex" : "hidden"} fixed inset-x-0 bottom-0 top-[61px] z-30 flex-col overflow-y-auto border-r border-linha bg-papel px-3 py-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[17.5rem] lg:shrink-0 lg:py-6`}>
        <Link href="/painel" className="mb-7 hidden px-3 lg:block"><Marca /></Link>
        <nav aria-label="Principal">
          <ul className="space-y-1">
            {itens.map(([href, rotulo, Ic]) => {
              const ativo = caminho === href || caminho.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link href={href} onClick={() => setAberto(false)} aria-current={ativo ? "page" : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-lg px-3 font-medium ${ativo ? "bg-caneta-fraca font-semibold text-caneta" : "text-tinta2 hover:bg-fundo hover:text-tinta"}`}>
                    <Ic size={18} className="shrink-0" aria-hidden />{rotulo}
                    {href === "/revisao" && vencidas > 0 && <span className="ml-auto rounded-full bg-caneta px-2 text-xs font-bold leading-5 text-sobre-caneta" title="Assuntos para revisar hoje">{vencidas}<span className="sr-only"> para revisar hoje</span></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <Link href="/fontes" className="mt-auto px-3 pb-3 text-sm text-tinta2 hover:underline">Fontes e direitos</Link>
        <div className="flex items-center justify-between gap-2 border-t border-linha px-3 pt-4">
          <span className="truncate text-sm font-semibold">{nome}</span>
          <form action={sair}><button className="botao botao-texto !min-h-9 text-sm">Sair</button></form>
        </div>
      </aside>
    </>
  );
}
