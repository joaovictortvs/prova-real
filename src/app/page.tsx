import { redirect } from "next/navigation";
import { usuarioAtual } from "@/server/contas/sessao";
export default async function Inicio() { redirect((await usuarioAtual()) ? "/painel" : "/entrar"); }
