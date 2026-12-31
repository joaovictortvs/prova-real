"use client";
import { useRef, useState, useTransition } from "react";
import { importarArquivo, type EstadoImportacao } from "@/app/acoes/admin";
import { numero, plural } from "@/lib/formato";
import { Aviso } from "./ui";

export function Importador() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [estado, setEstado] = useState<EstadoImportacao>({});
  const [pendente, iniciar] = useTransition();
  const campo = useRef<HTMLInputElement>(null);
  const enviar = (simular: boolean) => iniciar(async () => {
    const fd = new FormData();
    if (arquivo) fd.set("arquivo", arquivo);
    try {
      const r = await importarArquivo(fd, simular);
      setEstado(r);
      if (!simular && !r.erro) { setArquivo(null); if (campo.current) campo.current.value = ""; }
    } catch { setEstado({ erro: "O envio falhou. Verifique a conexão e tente de novo." }); }
  });
  const r = estado.resultado;
  return (
    <div className="space-y-4">
      <label className="block"><span className="mb-1 block text-sm font-semibold">Arquivo JSON ou CSV</span>
        <input ref={campo} type="file" accept=".json,.csv" className="entrada max-w-lg file:mr-3 file:rounded file:border-0 file:bg-caneta-fraca file:px-3 file:py-1 file:font-semibold file:text-caneta" onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); setEstado({}); }} /></label>
      <div className="flex flex-wrap gap-2">
        <button className="botao botao-neutro" disabled={!arquivo || pendente} onClick={() => enviar(true)}>{pendente ? "Processando…" : "Verificar arquivo"}</button>
        <button className="botao botao-principal" disabled={!arquivo || pendente || !estado.simulado || !r || r.criadas + r.atualizadas === 0} onClick={() => enviar(false)}>Importar</button>
      </div>
      {!estado.simulado && !r && !estado.erro && <p className="text-sm text-tinta2">Verifique primeiro: o arquivo é testado por inteiro sem gravar nada.</p>}
      {estado.erro && <Aviso tom="errado">{estado.erro}</Aviso>}
      {r && <Aviso tom={r.erros.length ? "aviso" : "certo"}>{estado.simulado ? "Verificação concluída, nada foi gravado. " : "Importação concluída. "}{plural(r.criadas, "questão nova", "questões novas")}, {numero(r.atualizadas)} com alterações, {numero(r.inalteradas)} sem mudança e {plural(r.erros.length, "erro", "erros")}.{r.erros.length > 0 && " As questões com erro ficam de fora; as demais são importadas."}</Aviso>}
      {r && r.erros.length > 0 && <div className="max-h-72 overflow-auto rounded-lg border border-linha"><table className="w-full text-sm"><thead className="sticky top-0 bg-fundo text-left"><tr><th className="px-3 py-2">Onde</th><th className="px-3 py-2">Problema</th></tr></thead><tbody>{r.erros.slice(0, 500).map((e, i) => <tr key={i} className="border-t border-linha align-top"><td className="px-3 py-2">{e.local}</td><td className="px-3 py-2">{e.mensagem}</td></tr>)}</tbody></table></div>}
    </div>
  );
}
