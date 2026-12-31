import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

const banco = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const criados: string[] = [];
const senha = "senha-de-teste-e2e";
test.beforeAll(() => banco.query("delete from tentativas_acesso"));
test.afterAll(async () => { await banco.query("delete from usuarios where email = any($1)", [criados]); await banco.end(); });

async function cadastrar(page: Page) {
  const email = `e2e-${randomUUID()}@teste.dev`;
  criados.push(email);
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Candidata Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Candidata" })).toBeVisible();
  return email;
}
const codigo = async (page: Page, i = 0) => Number((await page.getByRole("article").nth(i).getAttribute("aria-label"))!.match(/Q(\d+)/)![1]);
const gabarito = async (id: number) => (await banco.query("select gabarito from questoes where id = $1", [id])).rows[0].gabarito as string;
const marcar = (page: Page, i: number, letra: string) => page.getByRole("article").nth(i).locator(`label:has(input[value="${letra}"])`).click();

test("filtra, responde, erra, revisa em simulado e vê o desempenho", async ({ page }) => {
  await cadastrar(page);
  await page.getByRole("link", { name: "Resolver questões" }).first().click();
  await expect(page.getByRole("heading", { name: "Questões", exact: true })).toBeVisible();

  // Filtros combinados: disciplina + banca + ano
  await page.getByRole("button", { name: /^Disciplina/ }).click();
  await page.getByLabel("Buscar em Disciplina").fill("penal");
  await page.getByRole("checkbox", { name: /Direito Penal/ }).check();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Banca/ }).click();
  await page.getByRole("checkbox", { name: /FGV/ }).check();
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Ano, de" }).selectOption("2015");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/disciplina=\d+.*anoDe=2015/);
  const { rows: [{ n }] } = await banco.query("select count(*)::int n from questoes q join provas p on p.id=q.prova_id join concursos c on c.id=p.concurso_id join bancas b on b.id=c.banca_id join disciplinas d on d.id=q.disciplina_id where d.nome='Direito Penal' and b.sigla='FGV' and p.ano>=2015 and not q.desatualizada");
  await expect(page.getByText(`${n} questões encontradas`)).toBeVisible();

  // Salvar o filtro e reutilizar
  await page.getByRole("button", { name: "Salvar filtro" }).click();
  await page.getByLabel("Nome do filtro").fill("Penal FGV recente");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByRole("link", { name: "Penal FGV recente" })).toBeVisible();

  // Erra uma e acerta outra
  const q1 = await codigo(page, 0), g1 = await gabarito(q1);
  expect(await page.content()).not.toContain('"gabarito":"');
  await marcar(page, 0, g1 === "A" ? "B" : "A");
  await page.getByRole("article").nth(0).getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText(`Você errou. Gabarito: ${g1}.`)).toBeVisible();
  const g2 = await gabarito(await codigo(page, 1));
  await marcar(page, 1, g2);
  await page.getByRole("article").nth(1).getByRole("button", { name: "Confirmar resposta" }).click();
  await expect(page.getByText(`Você acertou. Gabarito: ${g2}.`)).toBeVisible();

  // Banco de revisão guarda o assunto
  await page.getByRole("link", { name: /Meu Banco de Revisão/ }).click();
  await expect(page.getByText("1 assunto em que você já errou.")).toBeVisible();
  await page.getByRole("link", { name: "Criar Simulado de Revisão" }).click();
  await page.getByLabel("Quantidade de questões").fill("3");
  await page.getByRole("button", { name: "Começar simulado" }).click();
  await expect(page.getByRole("heading", { name: "Simulado de Revisão" })).toBeVisible();

  // Responde duas, marca uma, recarrega e confere que nada se perdeu
  const cartao = page.getByRole("navigation", { name: "Cartão-resposta" });
  await page.locator('label:has(input[value="A"])').click();
  await page.getByRole("button", { name: "Conferir depois" }).click();
  await page.getByRole("button", { name: "Próxima" }).click();
  await expect(page.getByText("Questão 2", { exact: true })).toBeVisible();
  await page.locator('label:has(input[value="B"])').click();
  await expect(page.getByText("2 de 3 respondidas", { exact: true })).toBeVisible();
  await page.reload();
  await expect(cartao.getByRole("button", { name: "Questão 1, resposta A, marcada para conferir" })).toBeVisible();
  await expect(cartao.getByRole("button", { name: "Questão 2, resposta B" })).toBeVisible();
  await page.getByRole("button", { name: "Finalizar" }).click();
  await expect(page.getByText(/1 questão está em branco/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Finalizar" }).click();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible();
  await page.getByRole("link", { name: /^Marcadas/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Prova original" })).toHaveCount(1);

  // Painel soma tudo: 2 avulsas + 2 do simulado
  await page.getByRole("link", { name: "Painel" }).click();
  await expect(page.locator("dl").getByText("Questões resolvidas").locator("xpath=following-sibling::dd")).toHaveText("4");
  await page.getByRole("button", { name: "Aproveitamento" }).click();
  await page.getByRole("button", { name: "Mês" }).click();
  await expect(page.getByRole("img", { name: /Aproveitamento por mês/ })).toBeVisible();
  await page.getByRole("link", { name: "Histórico" }).click();
  await expect(page.getByText("4 respostas registradas.")).toBeVisible();
  await page.getByRole("link", { name: "Desempenho" }).click();
  await expect(page.getByRole("heading", { name: "Histórico de simulados" })).toBeVisible();
});

test("simulado por disciplina e tempo limite que finaliza sozinho", async ({ page }) => {
  await cadastrar(page);
  await page.goto("/simulados/novo");
  await page.getByLabel(/Concurso que você vai prestar/).fill("Polícia Civil de São Paulo");
  await page.getByLabel("Definir a quantidade de cada disciplina").check();
  await page.getByRole("spinbutton", { name: /^Direito Penal/ }).fill("3");
  await page.getByRole("spinbutton", { name: /^Direito Constitucional/ }).fill("2");
  await page.getByLabel("Tempo limite", { exact: true }).check();
  await page.getByRole("button", { name: "Começar simulado" }).click();
  await expect(page.getByRole("heading", { name: "Simulado para Polícia Civil de São Paulo" })).toBeVisible();
  await expect(page.getByText("0 de 5 respondidas")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);
  await page.locator('label:has(input[value="A"])').click();
  await expect(page.getByText("1 de 5 respondidas", { exact: true })).toBeVisible();
  const id = page.url().split("/").pop()!;
  await banco.query("update simulados set iniciado_em = now() - interval '14 minutes 58 seconds' where id = $1", [id]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Seu resultado" })).toBeVisible({ timeout: 15_000 });
});

test("cada pessoa só acessa o que é seu, e a administração é restrita", async ({ browser }) => {
  const a = await (await browser.newContext()).newPage(), b = await (await browser.newContext()).newPage();
  const email = await cadastrar(a); await cadastrar(b);
  await a.goto("/simulados/novo?modo=aleatorio");
  await a.getByRole("button", { name: "Começar simulado" }).click();
  await expect(a.getByRole("button", { name: "Finalizar" })).toBeVisible();
  for (const url of [a.url(), `${a.url()}/resultado`, "/admin", "/admin/questoes/1"]) {
    await b.goto(url);
    await expect(b.getByText("Página não encontrada")).toBeVisible();
  }
  await banco.query("update usuarios set papel = 'admin' where email = $1", [email]);
  await a.goto("/admin");
  const lote = { fonte: { nome: "E2E (fictício)" }, concurso: { nome: "x", ano: 2020, banca: "FGV", orgao: { nome: "x", categoria: "outro", esfera: "federal" } }, prova: { nome: "x" }, questoes: [{ numero: 1, tipo: "certo_errado", enunciado: "x", gabarito: "C", disciplina: "Português" }, { numero: 2, tipo: "certo_errado", enunciado: "y", gabarito: "A", disciplina: "Português" }] };
  await a.getByLabel("Arquivo JSON ou CSV").setInputFiles({ name: "l.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(lote)) });
  await a.getByRole("button", { name: "Verificar arquivo" }).click();
  await expect(a.getByText(/nada foi gravado.*1 questão nova.*1 erro/)).toBeVisible();
  await expect(a.getByRole("cell", { name: /precisa ser C \(certo\) ou E/ })).toBeVisible();
  const anonimo = await (await browser.newContext()).newPage();
  await anonimo.goto("/painel");
  await expect(anonimo).toHaveURL(/entrar/);
});

test("sai, erra a senha, entra de novo e muda para o tema escuro no celular", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 750 });
  const email = await cadastrar(page);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("errada-errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Olá, Candidata" })).toBeVisible();
  await page.goto("/configuracoes");
  await page.getByLabel("Aparência").selectOption("escuro");
  await page.getByLabel("Meta diária de questões").fill("35");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Alterações salvas.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "escuro");
  for (const rota of ["/painel", "/questoes", "/simulados/novo", "/configuracoes", "/revisao"]) {
    await page.goto(rota);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), rota).toBeLessThanOrEqual(0);
  }
});

test("pedido de remoção chega à administração e a questão sai do ar", async ({ page, browser }) => {
  const { rows: [{ id }] } = await banco.query("select id from questoes where not retirada and not anulada and not desatualizada order by id desc limit 1");
  const anonimo = await (await browser.newContext()).newPage();
  const autora = `Autora ${randomUUID().slice(0, 8)}`;
  await anonimo.goto(`/fontes?questao=Q${id}#pedido`);
  await expect(anonimo.getByRole("textbox", { name: "Questões" })).toHaveValue(`Q${id}`);
  await anonimo.getByLabel("Nome ou instituição").fill(autora);
  await anonimo.getByLabel("E-mail para resposta").fill("autora@teste.dev");
  await anonimo.getByLabel("Motivo").fill("Teste automatizado do canal de remoção.");
  await anonimo.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(anonimo.getByText(/Pedido \d+ registrado/)).toBeVisible();
  const email = await cadastrar(page);
  await banco.query("update usuarios set papel = 'admin' where email = $1", [email]);
  try {
    await page.goto("/admin");
    const item = page.getByRole("listitem").filter({ hasText: autora });
    await item.getByRole("link", { name: `Q${id}` }).click();
    await page.getByRole("button", { name: "Retirar do ar" }).click();
    await expect(page.getByRole("button", { name: "Devolver ao ar" })).toBeVisible();
    await page.goto(`/questoes/${id}`);
    await expect(page.getByText("Página não encontrada")).toBeVisible();
    await page.goto("/admin");
    await item.getByRole("button", { name: "Marcar como resolvido" }).click();
    await expect(item).toHaveCount(0);
  } finally {
    await banco.query("update questoes set retirada = false where id = $1", [id]);
    await banco.query("delete from pedidos_remocao where nome = $1", [autora]);
  }
});
