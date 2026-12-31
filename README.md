# Prova Real

Plataforma de estudo para concursos públicos: questões de provas reais com filtros combináveis, simulados, correção e um banco de revisão que prioriza os assuntos em que você mais erra.

## O que já funciona

| Área | Recursos |
| --- | --- |
| Questões | Filtros simultâneos por banca, área, órgão, estado, município, concurso, prova, cargo, ano, disciplina, assunto, tipo, dificuldade e situação. Busca sem acento, filtros salvos, correção no servidor |
| Simulados | Personalizado (com quantidade por disciplina), aleatório e de revisão. Cronômetro opcional, tempo limite, cartão-resposta, marcação para conferir e resultado corrigido |
| Meu Banco de Revisão | Cada erro registra o assunto, com domínio, prioridade e data da próxima revisão (revisão espaçada) |
| Desempenho | Evolução diária, semanal e mensal; aproveitamento por disciplina, assunto, banca e concurso; pontos fracos e assuntos dominados |
| Contas | Cadastro, login, recuperação por e-mail, troca de senha, preferências, tema claro e escuro, exclusão da conta |
| Administração | Importação JSON e CSV com verificação prévia, cadastro e edição de questões |

## O que há no banco de questões

**2.220 questões reais de 27 provas do Exame de Ordem (OAB), de 2010 a 2018**, com as 2.220 respostas conferidas com os gabaritos oficiais em PDF. É o que vem no repositório.

Há também um acervo adicional de **3.530 questões de 80 provas da FGV (2021 a 2026)**, de tribunais, Ministérios Públicos, assembleias, órgãos federais e prefeituras. Ele não está no repositório, porque a banca não declara licença aberta. Coloque os arquivos JSON em `data/extras/` e `npm run db:semear` os carrega junto.

Ainda **não há** questões de Polícia Civil, Militar, Federal ou Rodoviária Federal. Leia [docs/FONTES.md](docs/FONTES.md).

## Como executar

Você precisa de Node.js 22 ou superior e PostgreSQL 15 ou superior (ou Docker).

```bash
cp .env.example .env
docker compose up -d        # pule se já tiver um PostgreSQL e ajuste DATABASE_URL
npm install
npm run db:migrar           # cria as tabelas
npm run db:semear           # carrega bancas, estados e as 2.220 questões
npm run dev                 # http://localhost:3000
```

Crie sua conta na tela inicial e, para liberar a administração:

```bash
npm run admin -- seu@email.com
```

Sem Docker, crie o banco com `createuser provareal --pwprompt` e `createdb provareal -O provareal`. A migração cria a extensão `unaccent`, que faz parte do PostgreSQL.

## Configuração

| Variável | Para que serve |
| --- | --- |
| `DATABASE_URL` | Conexão com o PostgreSQL (obrigatória) |
| `APP_URL` | Endereço público. Entra nos links de e-mail e, se começar com `https://`, torna o cookie de sessão exclusivo de HTTPS |
| `SMTP_URL`, `EMAIL_REMETENTE` | Envio do link de recuperação. **Sem isso, em produção, ninguém consegue recuperar a senha.** Em desenvolvimento, o link aparece no terminal |
| `DATABASE_POOL` | Máximo de conexões por processo (padrão 10) |
| `TEST_DATABASE_URL` | Banco dos testes, **apagado a cada execução** |

## Colocar mais questões

```bash
npm run importar -- arquivo.json --simular   # confere sem gravar
npm run importar -- arquivo.json             # grava
```

Também dá para enviar pela tela Administração. Formatos, modelo CSV e o conversor de PDF estão em [docs/FONTES.md](docs/FONTES.md).

## Direitos sobre as questões

A página pública `/fontes` mostra a origem de tudo, avisa que o site não tem vínculo com as bancas e recebe pedidos de remoção, que aparecem em Administração. Uma questão retirada do ar some de listas, filtros e simulados novos, mas as estatísticas de quem respondeu são mantidas.

```bash
npm run retirar -- Q12 Q340                                              # questões avulsas
npm run retirar -- --textos-de-terceiros "Cadernos oficiais da FGV"      # notícias, poemas e trechos de livros
```

Acrescente `--devolver` para desfazer ou `--simular` para só contar. Leia as observações em [docs/FONTES.md](docs/FONTES.md) antes de abrir o site ao público.

## Testes

```bash
createdb provareal_test -O provareal   # uma vez; com Docker: docker compose exec banco createdb -U provareal provareal_test
npm test                               # regras, banco, importação e contas
npx playwright install chromium        # uma vez
npm run test:e2e                       # jornada completa no navegador, com o banco já semeado
npm run typecheck && npm run lint
```

## Produção

`npm run build` e `npm start`. Rode `npm run db:migrar` a cada versão. Use HTTPS e um proxy que **sobrescreva** os cabeçalhos `X-Real-IP` ou `X-Forwarded-For`, usados no limite de tentativas de login. Faça backup do PostgreSQL: ele guarda tudo.

## Documentação

- [docs/ARQUITETURA.md](docs/ARQUITETURA.md): decisões, modelo de dados, algoritmo de revisão e segurança
- [docs/FONTES.md](docs/FONTES.md): origem das questões, formatos de importação e limitações
