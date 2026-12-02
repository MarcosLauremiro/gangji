import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { client } from "./db";
import { fail } from "./lib/errors";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { deckRoutes } from "./routes/decks";
import { meRoutes } from "./routes/me";
import { webhookRoutes } from "./routes/webhooks";

export function createApp({ log = true } = {}) {
  const app = new Hono();
  if (log) app.use("*", logger());
  app.use("*", cors());

  /** O Railway usa isso pra saber se o serviço está de pé */
  app.get("/health", async (c) => {
    await client`select 1`;
    return c.json({ ok: true });
  });

  app.route("/v1/auth", authRoutes);
  app.route("/v1/decks", deckRoutes);
  app.route("/v1/me", meRoutes);
  app.route("/v1/admin", adminRoutes);
  app.route("/v1/webhooks", webhookRoutes);

  app.notFound((c) => fail(c, 404, "nao_encontrado", "Rota não encontrada."));
  app.onError((err, c) => {
    console.error(err);
    return fail(c, 500, "erro_interno", "Algo deu errado do nosso lado. Tente de novo.");
  });
  return app;
}
