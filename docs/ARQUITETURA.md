# Arquitetura

Uma aplicação Next.js (App Router, TypeScript) com PostgreSQL. As páginas consultam o banco no servidor e as mutações são server actions validadas com Zod. Não há API separada: o único cliente é a própria interface, e as regras ficam em `src/server`, sem dependência do Next.js, prontas para ganhar uma API se surgir um aplicativo.

## Pastas

| Caminho | Conteúdo |
| --- | --- |
| `src/app` | Páginas e server actions (`acoes/`) |
| `src/componentes` | Componentes de interface |
| `src/lib` | Funções puras: filtros na URL, algoritmo de revisão, formatação |
| `src/server` | Regras: `contas`, `estudo` (questões, respostas, revisão, simulados, estatísticas), `importacao` |
| `src/db`, `drizzle` | Esquema e migrações |
| `data/oab` | Questões reais incluídas |
| `scripts` | Migração, carga, importação, conversor de PDF |
| `testes` | Unidade e integração; `e2e` para o navegador |

## Modelo de dados

- **Catálogo:** `fontes`, `bancas`, `estados`, `municipios`, `orgaos` → `concursos` → `provas` → `questoes` → `alternativas`. `disciplinas` → `assuntos` (dois níveis, por `pai_id`).
- **Estudo:** `respostas` é o registro de tudo o que foi respondido, e todas as estatísticas saem dela. `simulados` e `simulado_questoes` guardam o andamento. `revisoes` tem uma linha por usuário e assunto.
- **Conta:** `usuarios`, `preferencias`, `filtros_salvos`, `sessoes`, `recuperacoes`.

A questão é identificada por prova e número, o que torna a importação repetível. Questão anulada tem resposta com `correta` nulo: não conta como acerto nem erro. Se o gabarito mudar, as respostas antigas são corrigidas de novo.

## Revisão espaçada

O código está em `src/lib/revisao.ts` e trabalha por **assunto**, no nível mais específico disponível.

- **Entrada:** o primeiro erro cria o registro, com revisão para o dia seguinte.
- **Domínio (0 a 1):** média móvel em que cada resposta nova pesa 25%.
- **Intervalo:** cresce só quando o acerto ocorre no dia previsto ou depois (3 dias, depois multiplicado pela facilidade, até 120). Um erro volta para 1 dia.
- **Prioridade (0 a 100):** 60% falta de domínio, 25% atraso, 15% erro recente. Cai aos poucos conforme a pessoa acerta.
- **Simulado de Revisão:** as vagas são divididas na proporção do quadrado da prioridade. Dentro do assunto, vêm primeiro as questões inéditas, depois as erradas e as respondidas há mais tempo.

A análise de pontos fracos exige 3 respostas no assunto, e "dominado" exige 5 respostas com 80% de acertos.

## Segurança

- Senhas com scrypt; tokens de sessão e de recuperação guardados só como hash. O link de recuperação vale 1 hora, uma única vez, e encerra as sessões abertas.
- Toda consulta de dados pessoais filtra pelo usuário da sessão. O id de outra pessoa se comporta como inexistente, e há testes para isso.
- O gabarito não vai para o navegador antes da resposta ou do fim do simulado.
- Limite de tentativas por conta e por IP em login, cadastro e recuperação.
- Cabeçalhos de segurança e CSP em produção. A CSP permite scripts embutidos, exigidos pelo Next.js sem nonce.

## Desempenho medido

Com 300 mil questões sintéticas e 20 mil respostas de um usuário, em 2 núcleos: lista com 4 filtros em 7 ms, lista sem filtro em 107 ms, busca textual em 15 ms, sorteio de simulado em 364 ms e consultas do painel em 232 ms. As opções de filtro (532 ms) ficam 1 minuto em cache.

## Pendências conhecidas

- Imagens em questões não são suportadas: o enunciado é só texto.
- As opções de filtro vão inteiras para o navegador. Com dezenas de milhares de concursos, passe a buscá-las sob demanda.
- O cadastro não confirma o e-mail.
- Atualidades, comentários de professores e questões discursivas dependem de conteúdo que ainda não existe no banco.
