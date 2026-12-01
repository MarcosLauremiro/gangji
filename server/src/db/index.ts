import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Configuração inválida: DATABASE_URL é obrigatória.");
  process.exit(1);
}

export const client = postgres(url, {
  max: Number(process.env.DB_POOL_SIZE ?? 5),
  // O Postgres do Railway (plano grátis) pode estar acordando: dá tempo pra conectar
  connect_timeout: 30,
  onnotice: () => {},
});

export const db = drizzle(client, { schema });
export type DB = typeof db;

const here = path.dirname(fileURLToPath(import.meta.url));

/** Aplica as migrações pendentes (roda sempre que o servidor sobe). */
export async function runMigrations() {
  await migrate(db, { migrationsFolder: path.join(here, "../../drizzle") });
}
