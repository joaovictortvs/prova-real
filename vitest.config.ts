import "dotenv/config";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const url = process.env.TEST_DATABASE_URL ?? "postgres://provareal:provareal@localhost:5432/provareal_test";
if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL precisa apontar para um banco com 'test' no nome: ele é apagado a cada execução.");

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["testes/**/*.test.ts"], globalSetup: "./testes/preparar.ts", fileParallelism: false, env: { DATABASE_URL: url } },
});
