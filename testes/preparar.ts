import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

export default async function () {
  const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL ?? "postgres://provareal:provareal@localhost:5432/provareal_test" });
  await pool.query("drop schema if exists public cascade; create schema public; drop schema if exists drizzle cascade");
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  await pool.end();
}
