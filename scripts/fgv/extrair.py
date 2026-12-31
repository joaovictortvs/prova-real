"""
Extrai questões de cadernos oficiais da FGV (PDF com texto, duas colunas) usando a
posição de cada linha na página. Descarta, com motivo, tudo o que perderia sentido
em texto puro: figuras, tabelas, fórmulas, sublinhados citados no enunciado etc.

  pip install pymupdf
  python3 scripts/fgv/extrair.py <pasta com uma subpasta por prova> <saida.json>
"""
import collections, json, math, os, re, subprocess, sys, unicodedata
import pymupdf

MEIO = 298
sem_acento = lambda s: unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
SOBRE = str.maketrans("0123456789+-n()", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ⁽⁾")
SUB = str.maketrans("0123456789+-()", "₀₁₂₃₄₅₆₇₈₉₊₋₍₎")
MARCADOR = re.compile(r"^(?:[•▪◦‣●–—-]\s|\(\s*\)|[IVX]{1,4}\s*[.)–-]\s|\d{1,2}[.)]\s)")

class Linha:
    __slots__ = ("x0", "x1", "y0", "y1", "texto", "tam", "negrito", "mono", "problema", "tipo", "pag", "col")
    def __init__(s, **k):
        for a in s.__slots__: setattr(s, a, k.get(a))

def montar(pedacos, base):
    """Une os trechos de uma mesma linha visual, convertendo expoentes e índices."""
    pedacos.sort(key=lambda p: p["bbox"][0])
    corpo = [p for p in pedacos if p["text"].strip()]
    if not corpo: return None
    tam = max(p["size"] for p in corpo)
    ref = max((p for p in corpo if p["size"] > tam * 0.9), key=lambda p: len(p["text"]))["origin"][1]
    texto, problema, fim = "", None, None
    for p in pedacos:
        t = p["text"].replace("\u00a0", " ").replace("\uf0b7", "•").replace("\uf0a7", "▪").replace("\u00ad", "")
        fonte = p["font"]
        if t.strip() and (p["flags"] & 1 or p["size"] < tam * 0.8) and tam <= base * 1.2:
            alvo = SOBRE if p["origin"][1] < ref - 0.5 or p["flags"] & 1 else SUB
            novo = t.translate(alvo)
            if not (t.strip() in "ºª°®™" or all(c not in t or c in " " for c in t.strip() if ord(c) not in alvo)): problema = "formula"
            elif p["origin"][1] == ref and not p["flags"] & 1: novo = t
            t = novo
        if re.search(r"math|MT-?Extra|Symbol|Wingdings", fonte, re.I) and re.search(r"[^\s•▪.,;()]", t): problema = problema or "formula"
        if re.search(r"[\ue000-\uf8ff\ufffd]", t): problema = "simbolo"
        if fim is not None and p["bbox"][0] - fim > 1.5 and texto and not texto.endswith(" ") and not t.startswith(" "): texto += " "
        texto += t; fim = p["bbox"][2]
    if re.fullmatch(r"[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ₀₁₂₃₄₅₆₇₈₉₊₋\s]+", texto) or len(texto.strip()) <= 3 and max(p["size"] for p in corpo) < base * 0.85: problema = "formula"
    y0, y1 = min(p["bbox"][1] for p in corpo), max(p["bbox"][3] for p in corpo)
    return Linha(x0=corpo[0]["bbox"][0], x1=corpo[-1]["bbox"][2], y0=y0, y1=y1, texto=re.sub(r"[ \t]+", " ", texto).strip(), tam=tam,
                 negrito=all(p["flags"] & 16 or "Bold" in p["font"] for p in corpo), mono=any(re.search("cour|consol|mono", p["font"], re.I) for p in corpo), problema=problema, tipo="texto")

def ler_paginas(doc):
    """Linhas, figuras e traços do caderno em ordem de leitura."""
    tamanhos = collections.Counter()
    for pg in doc:
        for b in pg.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                for s in l["spans"]: tamanhos[round(s["size"] * 2) / 2] += len(s["text"].strip())
    base = tamanhos.most_common(1)[0][0]
    repetidas = collections.Counter(tuple(round(v / 5) for v in i["bbox"]) for pg in doc for i in pg.get_image_info())
    tudo = []
    for n, pg in enumerate(doc):
        if n == 0: continue
        alto, itens = pg.rect.height, []
        dentro = lambda y0, y1: y0 > 54 and y1 < alto - 50
        spans = [s for b in pg.get_text("dict")["blocks"] for l in b.get("lines", []) if abs(l["dir"][1]) < 0.1 for s in l["spans"]]
        for col in (0, 1):
            meus = sorted((s for s in spans if (s["bbox"][0] >= MEIO) == bool(col) and dentro(s["bbox"][1], s["bbox"][3])), key=lambda s: s["origin"][1])
            grupo = []
            def fechar():
                l = montar(grupo, base) if grupo else None
                if l: l.pag, l.col = n, col; itens.append(l)
            for s in meus:
                if grupo and s["origin"][1] - grupo[0]["origin"][1] > 4.5: fechar(); grupo = []
                grupo.append(s)
            fechar()
        for i in pg.get_image_info():
            x0, y0, x1, y1 = i["bbox"]
            if repetidas[tuple(round(v / 5) for v in i["bbox"])] > 2 or not dentro(max(y0, 0), y1) and y1 > alto - 5: continue
            if (x1 - x0) * (y1 - y0) > 60 and y1 > 54: itens.append(Linha(x0=x0, x1=x1, y0=y0, y1=y1, tipo="figura", texto="", pag=n, col=int(x0 >= MEIO)))
        for d in pg.get_drawings():
            r = d["rect"]
            # Fundos brancos ou transparentes atrás do texto não são tabela.
            if not d.get("color") and (not d.get("fill") or min(d["fill"]) > 0.97): continue
            if not dentro(r.y0, r.y1) or r.width < 2 and r.height < 6 or abs(r.x0 - MEIO) < 8 and r.height > 200: continue
            itens.append(Linha(x0=r.x0, x1=r.x1, y0=r.y0, y1=r.y1, tipo="traco" if r.height < 2.5 else "forma", texto="", pag=n, col=int(r.x0 >= MEIO)))
        itens.sort(key=lambda l: (l.col, l.y0 if l.tipo == "texto" else l.y0 + 1))
        tudo += itens
    return tudo, base

def paragrafos(linhas, direita):
    """Refaz os parágrafos a partir do espaçamento e do fim de cada linha."""
    saida, ant = "", None
    esq = min((l.x0 for l in linhas), default=0)
    for l in linhas:
        t = l.texto
        if l.mono: t = "\u00a0" * max(0, round((l.x0 - esq) / 4.6)) + t
        if ant is None: saida = t
        else:
            troca = l.pag != ant.pag or l.col != ant.col
            passo = l.y0 - ant.y0
            if l.mono or ant.mono: saida += "\n" + t
            elif not troca and passo > (ant.y1 - ant.y0) * 1.36: saida += "\n\n" + t
            elif MARCADOR.match(t) or not troca and ant.x1 < direita[ant.col] - 55 and not re.search(r"[,a-zà-ú]$", ant.texto): saida += "\n" + t
            elif saida.endswith("-"): saida += t
            else: saida += " " + t
        ant = l
    return saida.strip()

FAIXA = re.compile(r"quest(?:ões|ao|ão)\s+(?:de\s+)?(?:n[ºo]s?\s*)?(\d{1,3})\s*(?:a|à|e|até|-|–)\s*(\d{1,3})", re.I)

def questoes(doc):
    itens, base = ler_paginas(doc)
    textos = [l for l in itens if l.tipo == "texto"]
    esq = {c: collections.Counter(round(l.x0) for l in textos if l.col == c).most_common(1)[0][0] for c in (0, 1) if any(l.col == c for l in textos)}
    dire = {c: max((l.x1 for l in textos if l.col == c), default=0) for c in (0, 1)}
    lista, atual, secao, preambulo, estado = [], None, None, [], "pre"
    for l in itens:
        if l.tipo == "texto":
            t = l.texto
            perto = l.x0 < esq.get(l.col, 0) + 14
            num = int(t) if re.fullmatch(r"\d{1,3}", t) else None
            if num and num == (atual["numero"] + 1 if atual else 1) and perto and (l.negrito or l.tam > base):
                atual = {"numero": num, "secao": secao, "enun": [], "alts": [], "marcas": [], "pre": preambulo}
                lista.append(atual); preambulo, estado = [], "enun"; continue
            if l.negrito and l.tam >= base * 1.2 and not re.fullmatch(r"[\d\W]+", t) and len(t) < 110:
                # Títulos seguidos formam um só: "Conhecimentos Específicos / Banco de Dados".
                secao = f"{secao} / {t}" if preambulo and preambulo[-1][0] == "secao" else t
                estado = "pre"; preambulo.append(("secao", secao)); continue
            m = re.match(r"^\(\s*([A-E])\s*\)\s*(.*)$", t)
            if atual and estado != "pre" and m and m[1] == "ABCDE"[len(atual["alts"])] if atual and len(atual["alts"]) < 5 else False:
                p = Linha(**{a: getattr(l, a) for a in Linha.__slots__}); p.texto = m[2]
                atual["alts"].append([p] if m[2] else []); atual["xalt"] = l.x0; estado = "alt"
                if l.problema: atual["marcas"].append(l.problema)
                continue
            if estado == "alt" and len(atual["alts"]) == 5 and l.x0 < atual["xalt"] + 6: estado = "pre"
        if estado == "pre": preambulo.append(("linha", l)); continue
        if l.tipo != "texto": atual["marcas"].append(l.tipo); continue
        if l.problema: atual["marcas"].append(l.problema)
        (atual["alts"][-1] if estado == "alt" else atual["enun"]).append(l)
    return lista, dire, esq

def intercalado(t):
    """Questão de relacionar cujas duas colunas foram lidas linha a linha."""
    tipos = "".join("p" if re.match(r"\(\s*\)", l) else "n" if re.match(r"\(?\d[.)–-]", l) else "" for l in t.split("\n"))
    return "pn" in tipos and "np" in tipos

NUMEROS = {p: i + 2 for i, g in enumerate(["duas two", "tr[eê]s three", "quatro four", "cinco five", "seis six", "sete seven", "oito eight", "nove nine", "dez ten"]) for p in g.split()}
def limite(corpo, numero):
    """"as próximas três questões", "the six questions that follow" → última questão coberta."""
    for p, n in NUMEROS.items():
        if re.search(rf"\b(?:{p}|{n})\b(?: \w+)? (?:quest[õo]|questions)|quest(?:ões|ions) (?:seguintes|a seguir)[^.]{{0,8}}\b{p}\b", corpo[:600] + " " + corpo[-300:], re.I): return numero + n - 1
    return None

def extrair(pdf):
    lista, dire, _ = questoes(pymupdf.open(pdf))
    apoio, saida, motivos = None, [], collections.Counter()
    for q in lista:
        linhas = []
        for tipo, v in q["pre"]:
            if tipo == "secao": apoio, linhas = None, []
            else: linhas.append(v)
        txt = [l for l in linhas if l.tipo == "texto"]
        if sum(len(l.texto) for l in txt) > 40 or any(l.tipo == "figura" for l in linhas):
            corpo = paragrafos(txt, dire); f = FAIXA.search(corpo)
            ruim = next((l.tipo if l.tipo != "texto" else l.problema for l in linhas if l.tipo in ("figura", "forma") or l.problema), None)
            apoio = {"texto": corpo, "ate": int(f[2]) if f else limite(corpo, q["numero"]), "ruim": ruim}
        if apoio and apoio["ate"] and q["numero"] > apoio["ate"]: apoio = None
        enun, alts = paragrafos(q["enun"], dire), [paragrafos(a, dire).replace("\n\n", "\n") for a in q["alts"]]
        tudo, m = enun + " " + " ".join(alts), collections.Counter(q["marcas"])
        fim = [a[-1:] in ".;:!?”\"’)…" for a in alts]
        motivo = (
            "alternativas incompletas" if len(alts) != 5 or not all(alts) else
            "enunciado vazio" if len(enun) < 15 else
            "figura" if m["figura"] else "tabela ou diagrama" if m["forma"] > 1 or m["traco"] > 3 else
            "fórmula ou símbolo" if m["formula"] or m["simbolo"] else
            "texto de apoio com figura ou fórmula" if apoio and apoio["ruim"] else
            "colunas intercaladas" if intercalado(enun) else
            "depende de formatação" if re.search(r"sublinhad|grifad|destacad|negrito|it[áa]lico|tachad", tudo, re.I) else
            "depende de outra questão ou de linha numerada" if re.search(r"quest[ãa]o anterior|\blinhas? \d", tudo, re.I) else
            "cita figura ausente" if re.search(r"(?:figura|imagem|gr[áa]fico|diagrama|charge|tirinha|tabela|quadro) (?:a seguir|abaixo|acima|seguinte|apresentad)|(?:observe|analise|considere) (?:a |o )(?:figura|imagem|gr[áa]fico|charge|tirinha|tabela|quadro)", tudo, re.I) else
            "cita texto ausente" if not apoio and (len(enun) < 260 or re.search("ingl", sem_acento(q["secao"] or ""))) and re.search(r"\b(?:do|no|o|ao|pelo) texto\b|\btexto [I1V]+\b|\b(?:text|passage|author|sentence|paragraph|article|excerpt)s?\b", enun, re.I) else
            "fim de alternativa suspeito" if sum(fim) == 4 else
            "alternativa longa demais" if max(map(len, alts)) > 8 * (sorted(map(len, alts))[2] + 25) else None)
        if motivo: motivos[motivo] += 1; q["motivo"] = motivo
        else: saida.append({"numero": q["numero"], "secao": q["secao"], "textoApoio": apoio["texto"] if apoio else None, "enunciado": enun, "alternativas": dict(zip("ABCDE", alts))})
    return saida, len(lista), motivos

# ---------------------------------------------------------------- gabarito
RESP = re.compile(r"^(?:[A-EX*]\*?|NULA|ANULADA)$", re.I)
RUIDO = re.compile(r"pcimark|pciconcursos|^p[áa]gina|gabarito|concurso p[úu]blico|edital|aplicad|provimento|quadro de pessoal|^\(?\*", re.I)
palavras = lambda s: set(re.findall(r"[a-z0-9]+", sem_acento(s))) - set("de da do das dos e em a o para com fgv prova tipo turno branca area nivel superior especialidade manha tarde".split())

def blocos_gabarito(txt):
    L = [l.strip() for l in txt.splitlines()]; saida, cab, atual, ultimo, turno, i = [], [], None, -9, None, 0
    while i < len(L):
        t = L[i].split()
        if re.search(r"\bmanh[ãa]\b", L[i], re.I): turno = "manha"
        if re.search(r"\btarde\b", L[i], re.I): turno = "tarde"
        if t and all(x.isdigit() for x in t):
            j = next((k for k in range(i + 1, min(i + 4, len(L))) if L[k]), i)
            r = L[j].split()
            if len(r) == len(t) and all(RESP.match(x) for x in r):
                if cab or atual is None or int(t[0]) in atual["resp"]:
                    atual = {"cab": " ".join(cab), "turno": turno, "resp": {}}; saida.append(atual); cab = []
                for n, x in zip(t, r): atual["resp"][int(n)] = x[0].upper() if re.fullmatch("[A-E]", x, re.I) else "*"
                i = j + 1; continue
        if L[i] and not RUIDO.search(L[i]) and len(L[i]) > 3:
            if i - ultimo > 5: cab = []
            cab.append(L[i]); ultimo = i
        i += 1
    return saida

def tipo_de(cab):
    m = re.search(r"(?:tipo|prova)\s*0?(\d)", sem_acento(cab)) or re.search(r"\s(\d)\s*(?:-|–)?\s*(?:turno|$)", sem_acento(cab))
    return int(m[1]) if m else 1 if re.search("branc", cab, re.I) else None

def escolher(blocos, titulo, total, turno):
    """
    Compara o cargo com o cabeçalho de cada bloco. Palavras que aparecem em quase todos
    os cabeçalhos (nome do órgão, por exemplo) quase não pesam. Só aceita vencedor claro:
    gabarito trocado é pior que prova ausente.
    """
    cabs = [palavras(re.sub(r"(?i)(tipo|prova)\s*\d", "", b["cab"])) for b in blocos]
    df = collections.Counter(t for c in cabs for t in c); n = len(cabs) + 1
    peso = lambda ts: sum(math.log(n / df[t]) if df[t] else 0.5 for t in ts)
    alvo, cand = palavras(titulo), []
    for b, c in zip(blocos, cabs):
        if tipo_de(b["cab"]) not in (None, 1) or len(b["resp"]) != total or not c: continue
        cand.append((peso(alvo & c) / (peso(alvo | c) or 1) + (0.05 if turno and b["turno"] == turno else 0), b))
    cand.sort(key=lambda x: -x[0])
    folga = cand[0][0] - max([x[0] for x in cand[1:] if x[1]["resp"] != cand[0][1]["resp"]], default=0) if cand else 0
    if not cand or cand[0][0] < (0.25 if folga > 0.1 else 0.45): return None, f"nenhum bloco do gabarito corresponde ao cargo ({cand[0][0]:.2f})" if cand else "nenhum bloco com o mesmo total de questões"
    if len(cand) > 1 and cand[1][0] > cand[0][0] - 0.05 and cand[1][1]["resp"] != cand[0][1]["resp"]: return None, "mais de um bloco do gabarito serve"
    return cand[0][1], None

if __name__ == "__main__":
    raiz, destino = sys.argv[1:3]; provas = []; geral = collections.Counter()
    for pasta in sorted(os.listdir(raiz)):
        d = os.path.join(raiz, pasta); pdfs = [f for f in os.listdir(d) if f.endswith(".pdf")]
        gabs = [f for f in pdfs if "gabarito" in f]; cad = [f for f in pdfs if "gabarito" not in f]
        if not gabs or not cad: print(pasta, "SEM ARQUIVO"); continue
        caderno = os.path.join(d, max(cad, key=lambda f: os.path.getsize(os.path.join(d, f))))
        gab = os.path.join(d, sorted(gabs, key=lambda f: "definitivo" not in f)[0])
        txt = subprocess.run(["pdftotext", "-layout", gab, "-"], capture_output=True, text=True).stdout
        capa = pymupdf.open(caderno)[0].get_text()
        qs, total, motivos = extrair(caderno)
        titulo = re.sub(r"^\d+_|-fgv-\d{4}$", "", pasta).replace("-", " ")
        turno = "manha" if re.search(r"\bmanh[ãa]\b", capa, re.I) else "tarde" if re.search(r"\btarde\b", capa, re.I) else None
        bloco, erro = escolher(blocos_gabarito(txt), titulo, total, turno)
        dt = re.search(r"(\d{1,2})/(\d{1,2})/(20\d\d)", " ".join(re.findall(r"(?i)aplicad[^\n]*(?:\n[^\n]*)?", txt)[:2]))
        provas.append({"id": pasta, "total": total, "erro": erro, "cabecalho": bloco and bloco["cab"], "definitivo": bool(re.search("definitiv", txt, re.I)), "data": f"{dt[3]}-{int(dt[2]):02}-{int(dt[1]):02}" if dt else None,
                       "gabarito": bloco and bloco["resp"], "questoes": qs, "tipo": tipo_de(capa)})
        geral.update(motivos)
        print(f"{pasta[:58]:58} {len(qs):3}/{total:3} {erro or bloco['cab'][:80]}")
    json.dump(provas, open(destino, "w"), ensure_ascii=False)
    print(sum(len(p["questoes"]) for p in provas), "extraídas de", sum(p["total"] for p in provas)); print(geral.most_common())
