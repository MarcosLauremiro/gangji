/**
 * Compras na loja (Google Play / App Store) pelo RevenueCat.
 * Só funcionam no app instalado (build de desenvolvimento ou da loja): no Expo Go e
 * no navegador ficam desligadas e o app mostra o aviso de sempre.
 */
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import type { PurchasesStoreProduct } from "react-native-purchases";

const KEY = Platform.select({
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  default: undefined,
});

/** Tem chave e está num app instalado (não Expo Go, não web) */
export const storeAvailable =
  Boolean(KEY) && Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type PurchasesModule = typeof import("react-native-purchases");
let mod: PurchasesModule | null = null;
let configuredFor: string | null = null;

function sdk(): PurchasesModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!mod) mod = require("react-native-purchases") as PurchasesModule;
  return mod;
}

/** Liga o RevenueCat com o id do usuário do Vira! (o servidor confere as compras por ele). */
async function ensureConfigured(userId: string) {
  const Purchases = sdk().default;
  if (configuredFor === userId) return;
  if (configuredFor === null) {
    Purchases.configure({ apiKey: KEY as string, appUserID: userId });
  } else {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
}

const productCache = new Map<string, PurchasesStoreProduct>();

async function product(userId: string, storeProductId: string): Promise<PurchasesStoreProduct | null> {
  if (productCache.has(storeProductId)) return productCache.get(storeProductId)!;
  await ensureConfigured(userId);
  const { default: Purchases, PRODUCT_CATEGORY } = sdk();
  const [found] = await Purchases.getProducts([storeProductId], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  if (found) productCache.set(storeProductId, found);
  return found ?? null;
}

/** Preço formatado pela loja, ex.: "R$ 6,90". null se não der pra saber. */
export async function storePrice(userId: string, storeProductId: string): Promise<string | null> {
  if (!storeAvailable) return null;
  try {
    return (await product(userId, storeProductId))?.priceString ?? null;
  } catch {
    return null;
  }
}

export type BuyResult = { ok: true } | { ok: false; cancelled: boolean; message: string };

export async function buy(userId: string, storeProductId: string): Promise<BuyResult> {
  if (!storeAvailable) return { ok: false, cancelled: false, message: "As compras funcionam no app instalado pela loja." };
  try {
    const p = await product(userId, storeProductId);
    if (!p) return { ok: false, cancelled: false, message: "Esse produto ainda não está disponível na loja." };
    await sdk().default.purchaseStoreProduct(p);
    return { ok: true };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    if (err.userCancelled) return { ok: false, cancelled: true, message: "" };
    return { ok: false, cancelled: false, message: "A compra não foi concluída. Nada foi cobrado." };
  }
}

/** Busca na loja o que essa conta já comprou (troca de celular, reinstalação). */
export async function restore(userId: string): Promise<boolean> {
  if (!storeAvailable) return false;
  try {
    await ensureConfigured(userId);
    await sdk().default.restorePurchases();
    return true;
  } catch {
    return false;
  }
}
