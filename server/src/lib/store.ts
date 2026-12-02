import { eq, isNotNull } from "drizzle-orm";
import { db } from "../db";
import { decks, entitlements, users } from "../db/schema";
import { env } from "../env";
import { CUSTOM_DECK_SLOT, deckProduct } from "./entitlements";

/** Produto da loja que vende +1 baralho próprio (consumível: cada compra soma uma vaga) */
export const CUSTOM_SLOT_STORE_ID = "vira.baralho_extra";

const API = "https://api.revenuecat.com/v1";

type NonSubscription = { id: string; is_sandbox?: boolean; purchase_date?: string; store?: string };
type Subscriber = { subscriber?: { non_subscriptions?: Record<string, NonSubscription[]> } };

export const storeEnabled = () => Boolean(env.REVENUECAT_SECRET_KEY);

/** Busca no RevenueCat as compras únicas da pessoa (o app usa o id do usuário como App User ID). */
async function fetchPurchases(userId: string): Promise<Record<string, NonSubscription[]>> {
  const res = await fetch(`${API}/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`RevenueCat respondeu ${res.status}`);
  const body = (await res.json()) as Subscriber;
  return body.subscriber?.non_subscriptions ?? {};
}

/**
 * Confere as compras da pessoa no RevenueCat e grava o que faltar em entitlements.
 * Cada compra entra uma vez só (transaction_id único), então pode chamar quantas vezes quiser.
 * Devolve quantas compras novas entraram.
 */
export async function syncPurchases(userId: string): Promise<number> {
  if (!storeEnabled()) return 0;
  const purchases = await fetchPurchases(userId);

  const priced = await db
    .select({ id: decks.id, storeProductId: decks.storeProductId })
    .from(decks)
    .where(isNotNull(decks.storeProductId));
  const deckByStoreId = new Map(priced.map((d) => [d.storeProductId as string, d.id]));

  const rows: (typeof entitlements.$inferInsert)[] = [];
  for (const [storeId, list] of Object.entries(purchases)) {
    const product =
      storeId === CUSTOM_SLOT_STORE_ID ? CUSTOM_DECK_SLOT : deckByStoreId.has(storeId) ? deckProduct(deckByStoreId.get(storeId)!) : null;
    if (!product) continue; // produto que o servidor não conhece: ignora
    for (const p of list) rows.push({ userId, product, source: "loja", transactionId: `rc:${p.id}` });
  }
  if (!rows.length) return 0;
  const inserted = await db.insert(entitlements).values(rows).onConflictDoNothing({ target: entitlements.transactionId }).returning({ id: entitlements.id });
  return inserted.length;
}

/** Confere se um id de usuário existe antes de sincronizar (o webhook manda qualquer App User ID). */
export async function userExists(userId: string) {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId));
  return Boolean(row);
}
