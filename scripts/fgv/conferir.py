"""
Trava de qualidade: compara os gabaritos extraídos com a extração independente feita
pelos autores do repositório T1-PLN. Qualquer divergência encerra com erro.

  python3 scripts/fgv/conferir.py extraidas.json "<T1-PLN>/parte 1/corpus"
"""
import json, os, sys

extraidas, corpus = sys.argv[1:3]
deles = {}
for x in json.load(open(os.path.join(corpus, "corpus.json")))["questoes"]: deles[x["prova"], x["numero_na_prova"]] = x["gabarito"]
for x in json.load(open(os.path.join(corpus, "descartadas.json"))): deles[x["prova"], x["numero"]] = x["gabarito"]
iguais, erros, sem_par = 0, [], 0
for p in json.load(open(extraidas)):
    for q in p["questoes"] if p["gabarito"] else []:
        meu, dele = p["gabarito"].get(str(q["numero"])), deles.get((p["id"], q["numero"]))
        if meu not in tuple("ABCDE") or dele not in tuple("ABCDE"): sem_par += 1
        elif meu == dele: iguais += 1
        else: erros.append((p["id"], q["numero"], meu, dele))
print(f"{iguais} gabaritos iguais, {len(erros)} divergentes, {sem_par} sem comparação (anuladas ou ausentes no outro conjunto)")
for e in erros: print("  divergência:", *e)
sys.exit(bool(erros))
