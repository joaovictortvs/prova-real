/** npm run admin -- email@exemplo.com */
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db, pool, usuarios } from "../src/db";

const email = process.argv[2];
if (!email) { console.error("Uso: npm run admin -- <e-mail de uma conta já cadastrada>"); process.exit(1); }
const r = await db.update(usuarios).set({ papel: "admin" }).where(sql`lower(${usuarios.email}) = lower(${email})`).returning({ id: usuarios.id });
console.log(r.length ? `${email} agora é administrador.` : `Nenhuma conta com o e-mail ${email}.`);
process.exitCode = r.length ? 0 : 1;
await pool.end();
