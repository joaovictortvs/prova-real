/**
 * Classificador de disciplina: Naive Bayes multinomial sobre o texto, combinado
 * com as transições entre áreas (as provas agrupam questões por disciplina),
 * decodificado com Viterbi. Treinado só com os rótulos manuais do próprio corpus.
 */
export type Item = { texto: string; area: string | null };

const PARADA = new Set("para como pela pelo pelos pelas seus suas esta este esse essa isso entre sobre deve ser sido seja caso acerca assinale opcao correta alternativa afirmativa considerando situacao hipotese forma quando qual quais nao com por que uma dos das nos nas foi era sua seu aos mais sem sob ante apos".split(" "));

export function termos(texto: string): string[] {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{3,}/g) ?? [];
  const uteis = t.filter((x) => !PARADA.has(x)).map((x) => x.slice(0, 8));
  const pares = uteis.slice(1).map((x, i) => `${uteis[i]}_${x}`);
  return [...new Set([...uteis, ...pares])];
}

export function treinar(provas: Item[][]) {
  const cont = new Map<string, Map<string, number>>();
  const total = new Map<string, number>();
  const docs = new Map<string, number>();
  const trans = new Map<string, Map<string, number>>();
  const vocab = new Set<string>();
  const soma = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

  for (const prova of provas) {
    let anterior: string | null = "^";
    for (const { texto, area } of prova) {
      if (area) {
        const c = cont.get(area) ?? cont.set(area, new Map()).get(area)!;
        for (const t of termos(texto)) { soma(c, t); soma(total, area); vocab.add(t); }
        soma(docs, area);
        if (anterior) soma(trans.get(anterior) ?? trans.set(anterior, new Map()).get(anterior)!, area);
      }
      anterior = area;
    }
  }
  const areas = [...docs.keys()];
  const V = vocab.size;
  const alfa = 0.05;

  const emissao = (texto: string) => {
    const ts = termos(texto).filter((t) => vocab.has(t));
    return areas.map((a) => {
      const c = cont.get(a)!;
      const den = Math.log(total.get(a)! + alfa * V);
      return ts.reduce((s, t) => s + Math.log((c.get(t) ?? 0) + alfa) - den, 0);
    });
  };
  const logT = (de: string, para: string) => {
    const m = trans.get(de);
    const n = m ? [...m.values()].reduce((x, y) => x + y, 0) : 0;
    return Math.log(((m?.get(para) ?? 0) + 0.1) / (n + 0.1 * areas.length));
  };

  /** Decodifica a prova inteira; rótulos já conhecidos entram como restrição. */
  const prever = (prova: Item[]): string[] => {
    const peso = 3;
    let v = areas.map((a) => peso * logT("^", a));
    const volta: number[][] = [];
    prova.forEach((q, i) => {
      const e = emissao(q.texto);
      const fixa = q.area ? areas.indexOf(q.area) : -1;
      const passo = areas.map((a, j) => {
        let k = 0, m = -Infinity;
        if (i === 0) m = v[j]!;
        else areas.forEach((b, x) => { const s = v[x]! + peso * logT(b, a); if (s > m) { m = s; k = x; } });
        return { k, s: m + (fixa >= 0 ? (fixa === j ? 0 : -1e9) : e[j]!) };
      });
      v = passo.map((p) => p.s);
      volta.push(passo.map((p) => p.k));
    });
    let j = v.indexOf(Math.max(...v));
    const saida: string[] = [];
    for (let i = prova.length - 1; i >= 0; i--) { saida.unshift(areas[j]!); j = volta[i]![j]!; }
    return saida;
  };
  return { prever };
}
