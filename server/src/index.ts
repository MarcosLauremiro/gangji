import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { runMigrations } from "./db";
import { env } from "./env";

await runMigrations();
console.log("Banco atualizado.");

serve({ fetch: createApp().fetch, port: env.PORT, hostname: "0.0.0.0" }, (info) => {
  console.log(`API do Vira! rodando na porta ${info.port}`);
  if (env.UNLOCK_ALL_DECKS) console.warn("Atenção: UNLOCK_ALL_DECKS=true — todos os baralhos pagos estão liberados.");
});
