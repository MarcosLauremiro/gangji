/**
 * Compras na loja (Google Play / App Store) pelo RevenueCat.
 * Só funcionam no app instalado (build de desenvolvimento ou da loja): no Expo Go e
 * no navegador ficam desligadas e o app mostra o aviso de sempre.
 */
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";
import type { PurchasesStoreProduct } from "react-native-purchases";
import { tr } from "../context/LanguageContext";

const KEY = Platform.select({
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  default: undefined,
});

/** Tem chave e está num app instalado (não Expo Go, não web) */
export const storeAvailable =
  Boolean(KEY) && Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type PurchasesModule = typeof import("react-native-purchases");
type CustomerInfo = import("react-native-purchases").CustomerInfo;
let mod: PurchasesModule | null = null;
let configured = false;

function sdk(): PurchasesModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!mod) mod = require("react-native-purchases") as PurchasesModule;
  return mod;
}

/**
 * Liga o RevenueCat. A pessoa fica com um id anônimo do próprio RevenueCat, e as
 * compras ficam presas à conta Google dela (Restaurar compras traz de volta).
 */
function ensureConfigured() {
  if (configured) return;
  sdk().default.configure({ apiKey: KEY as string });
  configured = true;
}

/** Ids dos produtos que essa conta comprou, segundo o RevenueCat (que confere com o Google). */
function ownedFrom(info: CustomerInfo): Set<string> {
  const ids = new Set<string>();
  for (const t of info.nonSubscriptionTransactions) ids.add(t.productIdentifier);
  for (const e of Object.values(info.entitlements.active)) ids.add(e.productIdentifier);
  return ids;
}

/** O que já foi comprado. null se não der pra saber agora (sem internet e sem cache). */
export async function ownedProducts(): Promise<Set<string> | null> {
  if (!storeAvailable) return null;
  try {
    ensureConfigured();
    return ownedFrom(await sdk().default.getCustomerInfo());
  } catch {
    return null;
  }
}

/** Avisa quando as compras mudam (compra concluída, reembolso, pendente que caiu). */
export function onOwnedChange(cb: (owned: Set<string>) => void): () => void {
  if (!storeAvailable) return () => {};
  ensureConfigured();
  const listener = (info: CustomerInfo) => cb(ownedFrom(info));
  sdk().default.addCustomerInfoUpdateListener(listener);
  return () => {
    sdk().default.removeCustomerInfoUpdateListener(listener);
  };
}

const productCache = new Map<string, PurchasesStoreProduct>();

async function product(storeProductId: string): Promise<PurchasesStoreProduct | null> {
  if (productCache.has(storeProductId)) return productCache.get(storeProductId)!;
  ensureConfigured();
  const { default: Purchases, PRODUCT_CATEGORY } = sdk();
  const [found] = await Purchases.getProducts([storeProductId], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  if (found) productCache.set(storeProductId, found);
  return found ?? null;
}

/** Preço formatado pela loja, ex.: "R$ 6,90". null se não der pra saber. */
export async function storePrice(storeProductId: string): Promise<string | null> {
  if (!storeAvailable) return null;
  try {
    return (await product(storeProductId))?.priceString ?? null;
  } catch {
    return null;
  }
}

export type BuyResult = { ok: true; owned?: Set<string> } | { ok: false; cancelled: boolean; message: string };

export async function buy(storeProductId: string): Promise<BuyResult> {
  if (!storeAvailable) return { ok: false, cancelled: false, message: tr("compra.soNaLoja") };
  try {
    const p = await product(storeProductId);
    if (!p) return { ok: false, cancelled: false, message: tr("compra.indisponivel") };
    const { customerInfo } = await sdk().default.purchaseStoreProduct(p);
    const owned = ownedFrom(customerInfo);
    // Pagamento pendente (ex.: boleto): a loja ainda não liberou
    if (!owned.has(storeProductId)) return { ok: false, cancelled: false, message: tr("erros.compraPendente") };
    return { ok: true, owned };
  } catch (e) {
    const err = e as { userCancelled?: boolean; message?: string };
    if (err.userCancelled) return { ok: false, cancelled: true, message: "" };
    return { ok: false, cancelled: false, message: tr("compra.naoConcluida") };
  }
}

/** Busca na loja o que essa conta Google já comprou (troca de celular, reinstalação). */
export async function restore(): Promise<Set<string> | null> {
  if (!storeAvailable) return null;
  try {
    ensureConfigured();
    return ownedFrom(await sdk().default.restorePurchases());
  } catch {
    return null;
  }
}
