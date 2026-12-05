import { and, asc, count, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db";
import { cards, decks } from "../db/schema";
import { env } from "../env";
import { optionalUser } from "../lib/auth";
import { ownedDeckIds } from "../lib/entitlements";
import { fail } from "../lib/errors";

export const deckRoutes = new Hono<{ Variables: { userId?: string } }>();
deckRoutes.use("*", optionalUser);

/**
 * Catálogo de baralhos oficiais (publicados e "em breve"), com a quantidade
 * de cartas aprovadas e se a pessoa já tem acesso.
 */
deckRoutes.get("/", async (c) => {
  const userId = c.get("userId");
  const [rows, counts, owned] = await Promise.all([
    db
      .select()
      .from(decks)
      .where(inArray(decks.status, ["publicado", "em-breve"]))
      .orderBy(asc(decks.sortOrder), asc(decks.name)),
    db
      .select({ deckId: cards.deckId, n: count() })
      .from(cards)
      .where(eq(cards.status, "aprovada"))
      .groupBy(cards.deckId),
    userId ? ownedDeckIds(userId) : Promise.resolve(new Set<string>()),
  ]);
  const countByDeck = new Map(counts.map((r) => [r.deckId, Number(r.n)]));

  return c.json({
    decks: rows.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      color: d.color,
      audience: d.audience,
      intensity: d.intensity,
      status: d.status,
      notice: d.notice,
      isFree: d.isFree,
      priceCents: d.priceCents,
      storeProductId: d.storeProductId,
      i18n: d.i18n ?? null,
      cardCount: countByDeck.get(d.id) ?? 0,
      unlocked: d.status === "publicado" && (d.isFree || env.UNLOCK_ALL_DECKS || owned.has(d.id)),
      updatedAt: d.updatedAt,
    })),
  });
});

/** Cartas aprovadas de um baralho. Baralhos pagos só pra quem tem acesso. */
deckRoutes.get("/:id/cards", async (c) => {
  const deckId = c.req.param("id");
  const [deck] = await db.select().from(decks).where(eq(decks.id, deckId));
  if (!deck || deck.status !== "publicado") {
    return fail(c, 404, "baralho_nao_encontrado", "Esse baralho não existe ou ainda não foi lançado.");
  }

  if (!deck.isFree && !env.UNLOCK_ALL_DECKS) {
    const userId = c.get("userId");
    if (!userId) return fail(c, 401, "sem_sessao", "Entre no app pra abrir esse baralho.");
    const owned = await ownedDeckIds(userId);
    if (!owned.has(deck.id)) {
      return fail(c, 403, "baralho_bloqueado", "Esse baralho ainda não é seu.", {
        storeProductId: deck.storeProductId,
        priceCents: deck.priceCents,
      });
    }
  }

  const rows = await db
    .select({
      id: cards.id,
      code: cards.code,
      title: cards.title,
      text: cards.text,
      kind: cards.kind,
      intensity: cards.intensity,
      points: cards.points,
      doses: cards.doses,
      credit: cards.credit,
      i18n: cards.i18n,
    })
    .from(cards)
    .where(and(eq(cards.deckId, deck.id), eq(cards.status, "aprovada")))
    .orderBy(asc(cards.code));

  return c.json({ deckId: deck.id, updatedAt: deck.updatedAt, cards: rows });
});
