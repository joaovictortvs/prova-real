import type { Metadata } from "next";
import { cadastrarQuestao } from "@/app/acoes/admin";
import { FormQuestao } from "@/componentes/form-questao";
import { Cabecalho } from "@/componentes/ui";
import { exigirAdmin } from "@/server/contas/sessao";
import { sugestoes } from "@/server/importacao/sugestoes";

export const metadata: Metadata = { title: "Cadastrar questão" };
export default async function Nova() {
  await exigirAdmin();
  return <><Cabecalho titulo="Cadastrar questão" texto="Use só questões de provas aplicadas, com a fonte indicada." /><FormQuestao nova acao={cadastrarQuestao} sugestoes={await sugestoes()} /></>;
}
