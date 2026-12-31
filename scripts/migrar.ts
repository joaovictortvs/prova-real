import "dotenv/config";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "../src/db";

await migrate(db, { migrationsFolder: "./drizzle" });
console.log("Banco atualizado.");
await pool.end();
