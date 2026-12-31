import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const porta = 3100;
export default defineConfig({
  testDir: "./testes/e2e", workers: 1, timeout: 60_000, reporter: "list",
  use: { baseURL: `http://localhost:${porta}`, locale: "pt-BR", timezoneId: "America/Sao_Paulo", trace: "retain-on-failure", launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {} },
  projects: [{ name: "computador", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } }],
  // Usa o banco de DATABASE_URL, já migrado e semeado, e a versão de produção.
  webServer: { command: `npm run build && npx next start -p ${porta}`, url: `http://localhost:${porta}/entrar`, timeout: 180_000, reuseExistingServer: true, env: { APP_URL: `http://localhost:${porta}` } },
});
