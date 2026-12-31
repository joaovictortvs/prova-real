import Link from "next/link";
import type { ReactNode } from "react";

export function Marca({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-lg font-bold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden><circle cx="16" cy="16" r="15" fill="var(--caneta)" /><path d="M9 16.6l4.8 4.8 9.4-10.4" fill="none" stroke="var(--sobre-caneta)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      Prova Real
    </span>
  );
}

export function Cabecalho({ titulo, texto, children }: { titulo: string; texto?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
        {texto && <p className="mt-1 max-w-[70ch] text-tinta2">{texto}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Secao({ titulo, texto, acao, children, className = "" }: { titulo: string; texto?: ReactNode; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`painel p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div><h2 className="text-base font-bold">{titulo}</h2>{texto && <p className="mt-0.5 max-w-[70ch] text-sm text-tinta2">{texto}</p>}</div>
        {acao}
      </div>
      {children}
    </section>
  );
}

export function Vazio({ titulo, children, acao }: { titulo: string; children?: ReactNode; acao?: { href: string; rotulo: string } }) {
  return (
    <div className="painel px-6 py-12 text-center">
      <p className="text-lg font-bold">{titulo}</p>
      {children && <p className="mx-auto mt-1 max-w-[52ch] text-tinta2">{children}</p>}
      {acao && <Link href={acao.href} className="botao botao-principal mt-5">{acao.rotulo}</Link>}
    </div>
  );
}

export function Campo({ rotulo, dica, children, className = "" }: { rotulo: string; dica?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-semibold">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-sm text-tinta2">{dica}</span>}
    </label>
  );
}

const TONS = { neutro: "bg-fundo text-tinta2", certo: "bg-certo-fundo text-certo", errado: "bg-errado-fundo text-errado", aviso: "bg-aviso-fundo text-aviso", caneta: "bg-caneta-fraca text-caneta" };
export function Selo({ tom = "neutro", children }: { tom?: keyof typeof TONS; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded px-2 py-0.5 text-[0.8125rem] font-semibold ${TONS[tom]}`}>{children}</span>;
}
export function Aviso({ tom, children, papel }: { tom: "errado" | "certo" | "aviso"; children: ReactNode; papel?: "alert" | "status" }) {
  return <div role={papel ?? (tom === "errado" ? "alert" : "status")} className={`rounded-lg px-3.5 py-2.5 text-sm font-medium ${TONS[tom]}`}>{children}</div>;
}

export function Paginacao({ pagina, total, porPagina, url }: { pagina: number; total: number; porPagina: number; url: (p: number) => string }) {
  const ultima = Math.max(1, Math.ceil(total / porPagina));
  if (ultima === 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-6 flex items-center justify-between gap-3">
      {pagina > 1 ? <Link className="botao botao-neutro" href={url(pagina - 1)}>Página anterior</Link> : <span />}
      <span className="text-sm text-tinta2">Página {pagina} de {ultima.toLocaleString("pt-BR")}</span>
      {pagina < ultima ? <Link className="botao botao-neutro" href={url(pagina + 1)}>Próxima página</Link> : <span />}
    </nav>
  );
}
