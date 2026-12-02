import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { customCards, customDecks, users } from "../db/schema";
import { type AuthVars, requireUser } from "../lib/auth";
import { customDeckQuota, MAX_CUSTOM_CARDS, ownedDeckIds } from "../lib/entitlements";
import { fail } from "../lib/errors";
import { storeEnabled, syncPurchases } from "../lib/store";

export const meRoutes = new Hono<AuthVars>();
meRoutes.use("*", requireUser);

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor no formato #RRGGBB");
const deckInput = z.object({
  name: z.string().trim().min(1, "Dê um nome pro baralho").max(40, "Nome com no máximo 40 letras"),
  color: hexColor,
});
const cardInput = z.object({
  title: z.string().trim().min(1, "Dê um título pra carta").max(60, "Título com no máximo 60 letras"),
  text: z.string().trim().min(1, "Escreva o desafio ou a pergunta").max(280, "Texto com no máximo 280 letras"),
  points: z.number().int().min(1).max(10).default(3),
  doses: z.number().int().min(1).max(5).nullable().default(null),
});

/** Erros de validação no formato padrão. */
function invalid(c: Parameters<typeof fail>[0], issues: z.core.$ZodIssue[]) {
  return fail(c, 422, "dados_invalidos", issues[0]?.message ?? "Dados inválidos", {
    fields: issues.map((i) => ({ field: i.path.join("."), message: i.message })),
  });
}

/**
 * Depois de uma compra (ou de "Restaurar compras"), o app chama isto:
 * o servidor confere no RevenueCat e libera o que foi pago.
 */
meRoutes.post("/purchases/sync", async (c) => {
  if (!storeEnabled()) return fail(c, 503, "loja_desligada", "As compras ainda não estão ligadas no servidor.");
  const userId = c.get("userId");
  try {
    const added = await syncPurchases(userId);
    const [owned, quota] = await Promise.all([ownedDeckIds(userId), customDeckQuota(userId)]);
    return c.json({ added, ownedDecks: [...owned], quota });
  } catch (e) {
    console.error(e);
    return fail(c, 502, "loja_indisponivel", "Não deu pra confirmar a compra agora. Tente de novo em instantes.");
  }
});

/** Conta, acessos e cota de baralhos próprios. */
meRoutes.get("/", async (c) => {
  const userId = c.get("userId");
  const [[user], owned, quota] = await Promise.all([
    db.select().from(users).where(eq(users.id, userId)),
    ownedDeckIds(userId),
    customDeckQuota(userId),
  ]);
  return c.json({
    user: { id: user.id, provider: user.provider, displayName: user.displayName, createdAt: user.createdAt },
    ownedDecks: [...owned],
    customDecks: quota,
  });
});

/** Baralhos próprios com as cartas. */
meRoutes.get("/decks", async (c) => {
  const userId = c.get("userId");
  const deckRows = await db
    .select()
    .from(customDecks)
    .where(eq(customDecks.userId, userId))
    .orderBy(asc(customDecks.createdAt));
  const cardRows = deckRows.length
    ? await db
        .select()
        .from(customCards)
        .where(inArray(
          customCards.customDeckId,
          deckRows.map((d) => d.id)
        ))
        .orderBy(asc(customCards.position), asc(customCards.createdAt))
    : [];
  const quota = await customDeckQuota(userId);
  return c.json({
    quota,
    decks: deckRows.map((d) => ({
      id: d.id,
      name: d.name,
      color: d.color,
      updatedAt: d.updatedAt,
      cards: cardRows
        .filter((card) => card.customDeckId === d.id)
        .map(({ id, title, text, points, doses }) => ({ id, title, text, points, doses })),
    })),
  });
});

/** Cria um baralho próprio, respeitando a cota (1 grátis + 1 por compra). */
meRoutes.post("/decks", async (c) => {
  const userId = c.get("userId");
  const parsed = deckInput.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return invalid(c, parsed.error.issues);

  const result = await db.transaction(async (tx) => {
    // Trava por usuário: duas criações ao mesmo tempo não furam o limite
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"custom-decks:" + userId}))`);
    const quota = await customDeckQuota(userId);
    if (quota.used >= quota.allowed) return { blocked: true as const, quota };
    const [deck] = await tx
      .insert(customDecks)
      .values({ userId, name: parsed.data.name, color: parsed.data.color })
      .returning();
    return { blocked: false as const, deck };
  });

  if (result.blocked) {
    return fail(c, 402, "precisa_comprar_baralho", "Você já usou seus baralhos próprios. Compre um baralho extra pra criar outro.", {
      quota: result.quota,
    });
  }
  const { id, name, color, updatedAt } = result.deck;
  return c.json({ deck: { id, name, color, updatedAt, cards: [] } }, 201);
});

async function findOwnDeck(userId: string, deckId: string) {
  if (!z.uuid().safeParse(deckId).success) return null;
  const [deck] = await db
    .select()
    .from(customDecks)
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)));
  return deck ?? null;
}

meRoutes.patch("/decks/:id", async (c) => {
  const deck = await findOwnDeck(c.get("userId"), c.req.param("id"));
  if (!deck) return fail(c, 404, "baralho_nao_encontrado", "Baralho não encontrado.");
  const parsed = deckInput.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return invalid(c, parsed.error.issues);
  const [updated] = await db
    .update(customDecks)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(customDecks.id, deck.id))
    .returning();
  return c.json({ deck: { id: updated.id, name: updated.name, color: updated.color, updatedAt: updated.updatedAt } });
});

meRoutes.delete("/decks/:id", async (c) => {
  const deck = await findOwnDeck(c.get("userId"), c.req.param("id"));
  if (!deck) return fail(c, 404, "baralho_nao_encontrado", "Baralho não encontrado.");
  await db.delete(customDecks).where(eq(customDecks.id, deck.id));
  return c.body(null, 204);
});

/** Adiciona carta (máximo de 25 por baralho). */
meRoutes.post("/decks/:id/cards", async (c) => {
  const deck = await findOwnDeck(c.get("userId"), c.req.param("id"));
  if (!deck) return fail(c, 404, "baralho_nao_encontrado", "Baralho não encontrado.");
  const parsed = cardInput.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return invalid(c, parsed.error.issues);

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"custom-cards:" + deck.id}))`);
    const [{ n }] = await tx.select({ n: count() }).from(customCards).where(eq(customCards.customDeckId, deck.id));
    if (Number(n) >= MAX_CUSTOM_CARDS) return null;
    const [card] = await tx
      .insert(customCards)
      .values({ customDeckId: deck.id, position: Number(n), ...parsed.data })
      .returning();
    await tx.update(customDecks).set({ updatedAt: new Date() }).where(eq(customDecks.id, deck.id));
    return card;
  });

  if (!result) {
    return fail(c, 422, "limite_de_cartas", `Cada baralho próprio tem no máximo ${MAX_CUSTOM_CARDS} cartas.`, {
      max: MAX_CUSTOM_CARDS,
    });
  }
  const { id, title, text, points, doses } = result;
  return c.json({ card: { id, title, text, points, doses } }, 201);
});

async function findOwnCard(deckId: string, cardId: string) {
  if (!z.uuid().safeParse(cardId).success) return null;
  const [card] = await db
    .select()
    .from(customCards)
    .where(and(eq(customCards.id, cardId), eq(customCards.customDeckId, deckId)));
  return card ?? null;
}

meRoutes.patch("/decks/:id/cards/:cardId", async (c) => {
  const deck = await findOwnDeck(c.get("userId"), c.req.param("id"));
  if (!deck) return fail(c, 404, "baralho_nao_encontrado", "Baralho não encontrado.");
  const card = await findOwnCard(deck.id, c.req.param("cardId"));
  if (!card) return fail(c, 404, "carta_nao_encontrada", "Carta não encontrada.");
  const parsed = cardInput.partial().safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return invalid(c, parsed.error.issues);
  const [updated] = await db.update(customCards).set(parsed.data).where(eq(customCards.id, card.id)).returning();
  await db.update(customDecks).set({ updatedAt: new Date() }).where(eq(customDecks.id, deck.id));
  const { id, title, text, points, doses } = updated;
  return c.json({ card: { id, title, text, points, doses } });
});

meRoutes.delete("/decks/:id/cards/:cardId", async (c) => {
  const deck = await findOwnDeck(c.get("userId"), c.req.param("id"));
  if (!deck) return fail(c, 404, "baralho_nao_encontrado", "Baralho não encontrado.");
  const card = await findOwnCard(deck.id, c.req.param("cardId"));
  if (!card) return fail(c, 404, "carta_nao_encontrada", "Carta não encontrada.");
  await db.delete(customCards).where(eq(customCards.id, card.id));
  await db.update(customDecks).set({ updatedAt: new Date() }).where(eq(customDecks.id, deck.id));
  return c.body(null, 204);
});
