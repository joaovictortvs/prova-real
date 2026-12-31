/**
 * Algoritmo de revisão espaçada por assunto. Funções puras, sem banco nem relógio.
 *
 * dominio     estimativa de 0 a 1 do quanto o conteúdo está dominado: média móvel
 *             exponencial dos resultados, em que respostas recentes pesam mais.
 * facilidade  multiplicador do intervalo (como no SM-2): cai a cada erro.
 * intervalo   dias até a próxima revisão. Só cresce quando o acerto acontece no
 *             dia previsto ou depois; acertar dez vezes seguidas hoje não prova
 *             retenção, então não adia a revisão dez vezes.
 */
export type EstadoRevisao = { dominio: number; facilidade: number; intervaloDias: number; proximaEm: Date; ultimoErroEm: Date };

export const DIA = 86_400_000;
const ALFA = 0.25;
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Primeira vez que o usuário erra o assunto. */
export function aoErrarPrimeiraVez(agora: Date): EstadoRevisao {
  return { dominio: 0.3, facilidade: 2.3, intervaloDias: 1, proximaEm: new Date(+agora + DIA), ultimoErroEm: agora };
}

export function aoResponder(e: EstadoRevisao, correta: boolean, agora: Date): EstadoRevisao {
  const dominio = e.dominio + ALFA * ((correta ? 1 : 0) - e.dominio);
  if (!correta) {
    return { dominio, facilidade: limitar(e.facilidade - 0.2, 1.3, 2.8), intervaloDias: 1, proximaEm: new Date(+agora + DIA), ultimoErroEm: agora };
  }
  if (agora < e.proximaEm) return { ...e, dominio };
  const intervaloDias = e.intervaloDias < 3 ? 3 : Math.round(limitar(e.intervaloDias * e.facilidade, 3, 120));
  return { ...e, dominio, facilidade: limitar(e.facilidade + 0.05, 1.3, 2.8), intervaloDias, proximaEm: new Date(+agora + intervaloDias * DIA) };
}

/**
 * Prioridade de 0 a 100: falta de domínio (60%), atraso da revisão (25%) e
 * proximidade do último erro (15%). Cai aos poucos conforme o domínio sobe.
 */
export function prioridade(e: EstadoRevisao, agora: Date): number {
  const atraso = limitar((+agora - +e.proximaEm) / DIA / Math.max(e.intervaloDias, 1) + 0.5, 0, 1) * (agora >= e.proximaEm ? 1 : 0);
  const recente = Math.exp(-Math.max(0, +agora - +e.ultimoErroEm) / DIA / 14);
  return Math.round(100 * (0.6 * (1 - e.dominio) + 0.25 * atraso + 0.15 * recente));
}

export type Nivel = "critico" | "atencao" | "evoluindo" | "dominado";
export function nivel(dominio: number): Nivel {
  return dominio >= 0.8 ? "dominado" : dominio >= 0.55 ? "evoluindo" : dominio >= 0.35 ? "atencao" : "critico";
}
export const NIVEIS: Record<Nivel, string> = { critico: "Dificuldade alta", atencao: "Dificuldade média", evoluindo: "Em evolução", dominado: "Dominado" };

/**
 * Distribui n questões entre assuntos na proporção do quadrado da prioridade, sem
 * passar do que existe disponível. O quadrado acentua a diferença entre um
 * assunto crítico e um quase dominado, sem zerar este último.
 */
export function distribuir(itens: { id: number; prioridade: number; disponiveis: number }[], n: number): Map<number, number> {
  const cotas = new Map<number, number>();
  const fila = itens.filter((i) => i.disponiveis > 0).sort((a, b) => b.prioridade - a.prioridade || a.id - b.id);
  // Método dos divisores (Sainte-Laguë): estável e exato, sem sobras de arredondamento.
  for (let k = 0; k < n; k++) {
    let melhor: (typeof fila)[number] | undefined, valor = -1;
    for (const i of fila) {
      const c = cotas.get(i.id) ?? 0;
      const v = Math.max(i.prioridade, 1) ** 2 / (2 * c + 1);
      if (c < i.disponiveis && v > valor) { melhor = i; valor = v; }
    }
    if (!melhor) break;
    cotas.set(melhor.id, (cotas.get(melhor.id) ?? 0) + 1);
  }
  return cotas;
}

/**
 * Peso de um assunto na análise de desempenho: taxa de erro suavizada (Laplace),
 * para que 1 erro em 1 resposta não pareça pior que 9 erros em 10, vezes a
 * incidência do assunto no banco de questões.
 */
export function pesoDeEstudo(acertos: number, total: number, incidencia: number): number {
  const erro = 1 - (acertos + 1) / (total + 2);
  return erro * Math.log2(1 + total) * (0.7 + 0.3 * limitar(incidencia, 0, 1));
}
