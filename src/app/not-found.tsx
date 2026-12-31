import { Vazio } from "@/componentes/ui";
export default function NaoEncontrada() {
  return <main className="mx-auto max-w-xl px-4 py-20"><Vazio titulo="Página não encontrada" acao={{ href: "/painel", rotulo: "Ir para o painel" }}>O endereço pode estar errado ou o conteúdo foi removido.</Vazio></main>;
}
