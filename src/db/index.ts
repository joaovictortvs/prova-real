import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Defina DATABASE_URL (veja .env.example).");

// Em desenvolvimento o módulo é recarregado a cada alteração; o pool é reaproveitado.
const g = globalThis as unknown as { pool?: Pool };
export const pool = g.pool ?? new Pool({ connectionString: url, max: Number(process.env.DATABASE_POOL ?? 10) });
if (process.env.NODE_ENV !== "production") g.pool = pool;

export const db = drizzle(pool, { schema, casing: "snake_case" });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Conexao = typeof db | Tx;
export * from "./schema";
