# Fontes de questões

## O que está incluído

Corpus [legal-nlp/oab-exams](https://github.com/legal-nlp/oab-exams), licença MIT (cópia em `data/oab/LICENSE.txt`), com 27 provas do Exame de Ordem de 2010 a 2018. `npm run preparar:oab -- <pasta do corpus>` refaz os arquivos de `data/oab` e um relatório.

| Dado | De onde vem | Confiança |
| --- | --- | --- |
| Enunciado e alternativas | Transcrição do corpus | Alta; pode haver erro de digitação |
| Gabarito | Corpus, **conferido um a um com o PDF oficial** | Alta, mas 24 das 27 folhas não são definitivas. A banca pode ter mudado respostas depois. A tela avisa |
| Banca | Corpus, corrigida: a prova de 2010.1 foi do CESPE/UnB, não da FGV | Alta |
| Disciplina | Manual em 1.289 questões; classificador em 931 | 91,7% de acerto do classificador, em validação cruzada com 1.260 questões |
| Assunto e subassunto | Regras por palavras (`scripts/oab/taxonomia.ts`) | **Não medida**. Marcado como "Assunto automático". 216 ficaram sem assunto |
| Comentário | Fundamento legal anotado no corpus, em 122 questões | Boa |
| Desatualizada | Processo Civil anterior ao CPC de 2015 | Regra por data. Outras mudanças de lei geram só um aviso em Trabalho, Ética e Internacional |

Corrija qualquer campo em Administração, Editar questões. O que você reclassificar não é sobrescrito por novas importações automáticas.

## Acervo adicional: cadernos da FGV

3.530 questões de 80 provas de cargos de TI, de 40 concursos de 2021 a 2026. Além de Tecnologia da Informação (2.362), trazem Português (415), legislação, Raciocínio Lógico (125), Administração Pública e vários ramos do Direito.

Os cadernos e gabaritos oficiais em PDF estão reunidos no repositório público [barbaradasilvadapper/T1-PLN](https://github.com/barbaradasilvadapper/T1-PLN), que os baixou do PCI Concursos. Nem a FGV nem aquele repositório declaram licença aberta. Por isso o resultado **não é publicado aqui** (`data/extras/` está no `.gitignore`), só o processo que o gera:

```bash
pip install pymupdf                      # e o pacote poppler-utils
git clone --depth 1 https://github.com/barbaradasilvadapper/T1-PLN.git
python3 scripts/fgv/extrair.py "T1-PLN/parte 1/dados/pdfs" extraidas.json
python3 scripts/fgv/conferir.py extraidas.json "T1-PLN/parte 1/corpus"
mkdir -p data/extras && npx tsx scripts/fgv/montar.ts extraidas.json data/extras/fgv.json
npm run db:semear
```

| Dado | Confiança |
| --- | --- |
| Gabarito | Lido do PDF da banca, por cargo e tipo. 4.857 respostas comparadas com uma extração independente, sem divergência. 55 das 80 folhas são preliminares |
| Texto | Extraído do PDF oficial. Mais de mil questões com figura, tabela, fórmula, sublinhado ou texto de apoio incompleto foram descartadas |
| Disciplina | Título da seção do caderno. Em 185 questões, classificador com 90% de acerto em validação cruzada |
| Assunto | Regras por palavras, precisão **não medida** |
| Repetidas | 1.373 questões comuns a vários cargos aparecem só na primeira prova. "Ver a prova inteira" pode, portanto, não mostrar todas |

15 das 95 provas ficaram de fora: o gabarito do cargo não pôde ser identificado com segurança ou o caderno não foi lido por completo.

### Fontes avaliadas e recusadas

- **ENEM (`yunger7/enem-api`)**: enunciados cortados, disciplinas trocadas e sem gabarito oficial para conferir. Também não é concurso público.
- **`araujochavesjr/estudoquest`**: questões sem a prova de origem, com códigos típicos de um site de questões.

## Antes de abrir o site ao público

Isto não é orientação jurídica. Há decisões que não reconhecem proteção autoral a questões de prova (TJSP, Apelação 1112376-68.2021.8.26.0100, por maioria), mas elas não obrigam outros juízes, e não encontramos autorização da FGV. O risco maior está em **notícias, poemas e trechos de livros** reproduzidos nas questões, cujos direitos são de outros autores.

Para um site público e gratuito, gere o acervo com `montar.ts … --sem-textos-de-terceiros` ou, com as questões já importadas, use `npm run retirar -- --textos-de-terceiros "Cadernos oficiais da FGV"`. A seleção é automática (`src/lib/terceiros.ts`) e pode deixar passar casos, como citações curtas. Para um site pago ou com anúncios, consulte um advogado e peça autorização à banca.

## Como ampliar

Não encontramos base aberta, com licença clara, de questões de concursos de polícias. Copiar o acervo de sites de questões não é uma opção. Os caminhos são:

1. **Provas oficiais em PDF** publicadas pelas bancas (FGV, CEBRASPE, FCC, VUNESP e outras), com o conversor abaixo. Confira os termos de uso de cada banca antes de redistribuir.
2. **Acervo licenciado** de um parceiro ou fornecedor, em JSON ou CSV.
3. **Cadastro manual** em Administração.

### Converter PDF

Precisa do `pdftotext` (`apt install poppler-utils` ou `brew install poppler`).

```bash
npm run extrair:pdf -- caderno.pdf gabarito.pdf metadados.json saida.json --tipo 1
```

`metadados.json` tem os blocos `fonte`, `concurso` e `prova` do formato abaixo e, se quiser, `"disciplinaPadrao"`. Use `--colunas 1` para cadernos de uma coluna. O conversor relata cada questão que não conseguiu ler.

Foi testado com 8 cadernos da FGV (2013 a 2018): leu 639 de 640 questões, com o mesmo gabarito da versão conferida, exceto 2 anuladas que o gabarito preliminar não indicava. **Não foi testado com outras bancas**, não lê itens de certo ou errado nem provas digitalizadas, e o resultado precisa de revisão, inclusive da disciplina.

### Formato JSON

Um objeto por prova, ou uma lista deles:

```json
{
  "fonte": { "nome": "Site oficial da banca", "url": "https://…", "licenca": null },
  "concurso": {
    "nome": "Nome do concurso", "ano": 2024, "banca": "VUNESP",
    "orgao": { "nome": "Polícia Civil do Estado de São Paulo", "sigla": "PC-SP", "categoria": "policia_civil", "esfera": "estadual", "uf": "SP", "municipio": null }
  },
  "prova": { "nome": "Prova objetiva", "cargo": "Investigador", "dataAplicacao": "2024-01-31", "nivel": "superior", "gabaritoStatus": "definitivo", "urlProva": null, "urlGabarito": null },
  "questoes": [
    {
      "numero": 1, "tipo": "multipla_escolha", "textoApoio": null, "enunciado": "…",
      "alternativas": { "A": "…", "B": "…", "C": "…", "D": "…", "E": "…" }, "gabarito": "C",
      "anulada": false, "desatualizada": false, "alerta": null,
      "disciplina": "Direito Penal", "assunto": "…", "subassunto": null, "dificuldade": null,
      "comentario": null, "comentarioFonte": null
    }
  ]
}
```

- `categoria`: `policia_civil`, `policia_militar`, `policia_federal`, `policia_rodoviaria_federal`, `tribunal`, `ministerio_publico`, `prefeitura`, `orgao_estadual`, `orgao_federal`, `conselho_profissional`, `outro`
- `esfera`: `federal`, `estadual`, `municipal`. `nivel`: `fundamental`, `medio`, `tecnico`, `superior`. `dificuldade`: `facil`, `media`, `dificil`
- `tipo`: `multipla_escolha` ou `certo_errado`. Em certo ou errado, omita `alternativas` e use `C` ou `E` no gabarito.

O CSV tem uma linha por questão, com vírgula ou ponto e vírgula. O modelo está em `public/modelo-importacao.csv` e na tela de Administração.

A dificuldade, quando a fonte não informa, passa a ser calculada após 20 respostas à questão.
