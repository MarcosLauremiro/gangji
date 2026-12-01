import { and, count, eq, like } from "drizzle-orm";
import { db } from "../db";
import { customDecks, entitlements } from "../db/schema";

/** Todo mundo pode criar 1 baralho próprio de graça */
export const FREE_CUSTOM_DECKS = 1;
/** Limite de cartas por baralho próprio */
export const MAX_CUSTOM_CARDS = 25;

export const deckProduct = (deckId: string) => `deck:${deckId}`;
export const CUSTOM_DECK_SLOT = "custom-deck-slot";

/** IDs dos baralhos oficiais que a pessoa comprou ou ganhou. */
export async function ownedDeckIds(userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ product: entitlements.product })
    .from(entitlements)
    .where(and(eq(entitlements.userId, userId), like(entitlements.product, "deck:%")));
  return new Set(rows.map((r) => r.product.slice("deck:".length)));
}

/** Quantos baralhos próprios a pessoa pode ter e quantos já criou. */
export async function customDeckQuota(userId: string) {
  const [[slots], [used]] = await Promise.all([
    db
      .select({ n: count() })
      .from(entitlements)
      .where(and(eq(entitlements.userId, userId), eq(entitlements.product, CUSTOM_DECK_SLOT))),
    db.select({ n: count() }).from(customDecks).where(eq(customDecks.userId, userId)),
  ]);
  const allowed = FREE_CUSTOM_DECKS + Number(slots?.n ?? 0);
  return { allowed, used: Number(used?.n ?? 0), maxCardsPerDeck: MAX_CUSTOM_CARDS };
}
