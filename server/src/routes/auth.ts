import { Hono } from "hono";
import { db } from "../db";
import { users } from "../db/schema";
import { issueToken } from "../lib/auth";
import { fail } from "../lib/errors";

/** Limite simples por IP pra evitar criação de contas em massa. */
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 30;
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

export const authRoutes = new Hono();

/**
 * Cria uma conta anônima. O app chama isso na primeira abertura
 * e guarda o token no aparelho.
 */
authRoutes.post("/anonymous", async (c) => {
  const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) {
    return fail(c, 429, "muitas_tentativas", "Muitas contas criadas a partir desta rede. Tente de novo mais tarde.");
  }
  const [user] = await db.insert(users).values({ provider: "anon" }).returning({ id: users.id, createdAt: users.createdAt });
  const token = await issueToken(user.id);
  return c.json({ token, user: { id: user.id, provider: "anon", createdAt: user.createdAt } }, 201);
});
