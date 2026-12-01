import { count, eq, gte, sql } from "drizzle-orm";
import { Hono } from "hono";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "../db";
import { cards, customCards, customDecks, entitlements, users } from "../db/schema";
import { env } from "../env";
import { CUSTOM_DECK_SLOT } from "../lib/entitlements";
import { fail } from "../lib/errors";

export const adminRoutes = new Hono();

/** Só com o ADMIN_TOKEN no cabeçalho Authorization: Bearer <token>. */
adminRoutes.use("*", async (c, next) => {
  if (!env.ADMIN_TOKEN) return fail(c, 404, "nao_encontrado", "Não encontrado.");
  const given = Buffer.from(c.req.header("authorization")?.replace(/^Bearer /, "") ?? "");
  const expected = Buffer.from(env.ADMIN_TOKEN);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return fail(c, 401, "sem_permissao", "Token de administração inválido.");
  }
  await next();
});

const grantInput = z.object({
  userId: z.uuid(),
  /** "deck:<id>" ou "custom-deck-slot" */
  product: z.string().regex(/^(deck:[a-z0-9-]+|custom-deck-slot)$/),
  source: z.enum(["promo", "admin"]).default("admin"),
});

/** Dá um baralho ou uma vaga de baralho próprio (testes, brindes, influenciadores). */
adminRoutes.post("/grants", async (c) => {
  const parsed = grantInput.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 422, "dados_invalidos", parsed.error.issues[0]?.message ?? "Dados inválidos");
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, parsed.data.userId));
  if (!user) return fail(c, 404, "usuario_nao_encontrado", "Usuário não encontrado.");
  const [row] = await db.insert(entitlements).values(parsed.data).returning();
  return c.json({ entitlement: row }, 201);
});

/** Números pro painel e pro pitch: usuários, ativos, baralhos próprios, vendas. */
adminRoutes.get("/stats", async (c) => {
  const day = new Date(Date.now() - 24 * 3600 * 1000);
  const week = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [[total], [dau], [wau], [ownDecks], [ownCards], [approved], sales] = await Promise.all([
    db.select({ n: count() }).from(users),
    db.select({ n: count() }).from(users).where(gte(users.lastSeenAt, day)),
    db.select({ n: count() }).from(users).where(gte(users.lastSeenAt, week)),
    db.select({ n: count() }).from(customDecks),
    db.select({ n: count() }).from(customCards),
    db.select({ n: count() }).from(cards).where(eq(cards.status, "aprovada")),
    db
      .select({ product: entitlements.product, n: count() })
      .from(entitlements)
      .where(eq(entitlements.source, "loja"))
      .groupBy(entitlements.product)
      .orderBy(sql`count(*) desc`),
  ]);
  return c.json({
    users: { total: Number(total.n), activeLast24h: Number(dau.n), activeLast7d: Number(wau.n) },
    customDecks: { decks: Number(ownDecks.n), cards: Number(ownCards.n) },
    content: { approvedCards: Number(approved.n) },
    storeSales: sales.map((s) => ({ product: s.product, count: Number(s.n) })),
    extraDeckSlotsSold: Number(sales.find((s) => s.product === CUSTOM_DECK_SLOT)?.n ?? 0),
  });
});
