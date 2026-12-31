"use client";
export default function Erro({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-xl font-bold">Não foi possível carregar esta página</h1>
      <p className="mt-1 text-tinta2">Suas respostas já confirmadas estão salvas. Verifique a conexão e tente de novo.</p>
      <button className="botao botao-principal mt-5" onClick={reset}>Tentar de novo</button>
    </main>
  );
}
