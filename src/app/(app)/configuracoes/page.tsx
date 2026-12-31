import type { Metadata } from "next";
import { excluirConta, trocarSenha } from "@/app/acoes/contas";
import { FormConta } from "@/componentes/form-conta";
import { FormPreferencias } from "@/componentes/form-preferencias";
import { Cabecalho, Secao } from "@/componentes/ui";
import { exigirUsuario } from "@/server/contas/sessao";

export const metadata: Metadata = { title: "Configurações" };
export default async function Configuracoes() {
  const u = await exigirUsuario();
  return (
    <>
      <Cabecalho titulo="Configurações" texto={`Conta de ${u.email}.`} />
      <div className="max-w-3xl space-y-5">
        <Secao titulo="Perfil e preferências"><FormPreferencias nome={u.nome} p={u.preferencias} /></Secao>
        <Secao titulo="Senha"><div className="max-w-sm"><FormConta acao={trocarSenha} botao="Alterar senha" enviando="Alterando…" campos={[{ nome: "senhaAtual", rotulo: "Senha atual", tipo: "password", auto: "current-password" }, { nome: "senha", rotulo: "Nova senha", tipo: "password", auto: "new-password", min: 8, dica: "Pelo menos 8 caracteres." }]} /></div></Secao>
        <Secao titulo="Excluir conta" texto="Apaga sua conta, respostas, simulados, revisão e filtros. Não dá para desfazer."><details><summary className="w-fit font-semibold text-errado">Quero excluir minha conta</summary><div className="mt-4 max-w-sm"><FormConta perigo acao={excluirConta} botao="Excluir minha conta" enviando="Excluindo…" campos={[{ nome: "senha", rotulo: "Digite sua senha para confirmar", tipo: "password", auto: "current-password" }]} /></div></details></Secao>
      </div>
    </>
  );
}
