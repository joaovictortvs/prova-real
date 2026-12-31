export const FUSO = "America/Sao_Paulo";
const nf = new Intl.NumberFormat("pt-BR");
export const numero = (n: number) => nf.format(n);
export const porcento = (parte: number, total: number) => (total ? `${Math.round((100 * parte) / total)}%` : "–");
export const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;

export function duracao(seg: number): string {
  if (seg < 60) return `${Math.round(seg)} s`;
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60);
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}
export function relogio(seg: number): string {
  const s = Math.max(0, Math.floor(seg)), h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
const df = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" });
const dhf = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const iso = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO });
export const data = (d: Date) => df.format(d);
export const dataHora = (d: Date) => dhf.format(d);
export const diaIso = (d: Date) => iso.format(d);

/** "hoje", "ontem", "há 5 dias", "amanhã", "em 3 dias" */
export function relativo(d: Date, agora = new Date()): string {
  const dias = Math.round((Date.parse(diaIso(d)) - Date.parse(diaIso(agora))) / 86_400_000);
  if (dias === 0) return "hoje";
  if (dias === -1) return "ontem";
  if (dias === 1) return "amanhã";
  return dias < 0 ? `há ${-dias} dias` : `em ${dias} dias`;
}
