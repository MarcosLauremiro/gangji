import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import bundled from "../data/bundled-content.json";
import { api, ApiError, hasApi } from "../lib/api";
import * as store from "../lib/purchases";
import { openSealed, SealedDeck } from "../lib/lockedContent";
import { localize } from "../lib/i18n";
import { readJson, readToken, writeJson, writeToken } from "../lib/storage";
import { tr, useLanguage } from "./LanguageContext";
import {
  CustomDeck,
  customDeckIdFromRoute,
  CustomQuota,
  DeckInfo,
  GameCard,
  isCustomDeckId,
  MAX_CUSTOM_CARDS,
  MIX_COLOR,
  MIX_DECK_ID,
} from "../lib/types";

const BUNDLED_DECKS = bundled.decks as DeckInfo[];
const BUNDLED_CARDS = bundled.cards as Record<string, GameCard[]>;
/** Cartas dos baralhos pagos, cifradas: só abrem depois da compra */
const SEALED = (bundled as { locked?: Record<string, SealedDeck> }).locked ?? {};
const DEFAULT_QUOTA: CustomQuota = { allowed: 1, used: 0, maxCardsPerDeck: MAX_CUSTOM_CARDS };

type CachedCards = { updatedAt: string; cards: GameCard[] };

/** Resultado de uma ação no baralho próprio: ou deu certo, ou vem o motivo */
export type ActionResult<T> = { ok: true; value: T } | { ok: false; code: string; message: string };

export type CardInput = { title: string; text: string; points: number; doses: number | null };

/** Informações pra mostrar um baralho (oficial ou próprio) nas telas */
export interface DeckMeta {
  id: string;
  name: string;
  description: string;
  color: string;
  notice: string | null;
  isCustom: boolean;
  unlocked: boolean;
  cardCount: number;
  /** Só nos baralhos oficiais */
  audience?: DeckInfo["audience"];
}

interface ContentValue {
  catalog: DeckInfo[];
  customDecks: CustomDeck[];
  quota: CustomQuota;
  /** Conseguiu falar com o servidor na última tentativa */
  online: boolean;
  /** Primeira carga terminou (cache lido) */
  ready: boolean;
  refresh: () => Promise<void>;
  getDeckMeta: (routeId: string) => DeckMeta | null;
  /** Baralhos escolhidos pra mistura (ids de rota) */
  mixSelection: string[];
  setMixSelection: (ids: string[]) => void;
  /** Cartas já carregadas na memória (sem esperar) */
  peekCards: (routeId: string) => GameCard[] | null;
  loadCards: (routeId: string) => Promise<GameCard[]>;
  createDeck: (name: string, color: string) => Promise<ActionResult<CustomDeck>>;
  updateDeck: (deckId: string, data: { name?: string; color?: string }) => Promise<ActionResult<null>>;
  deleteDeck: (deckId: string) => Promise<ActionResult<null>>;
  addCard: (deckId: string, card: CardInput) => Promise<ActionResult<GameCard>>;
  updateCard: (deckId: string, cardId: string, card: Partial<CardInput>) => Promise<ActionResult<GameCard>>;
  deleteCard: (deckId: string, cardId: string) => Promise<ActionResult<null>>;
  /** Compras na loja ligadas neste aparelho (app instalado, com chave do RevenueCat) */
  storeAvailable: boolean;
  /** Preço da loja, ex.: "R$ 6,90" (null enquanto não sabe) */
  priceOf: (storeProductId: string) => Promise<string | null>;
  /** Compra na loja; o RevenueCat confirma e o baralho abre */
  purchase: (storeProductId: string) => Promise<store.BuyResult>;
  /** Busca de novo o que essa conta da loja já comprou */
  restorePurchases: () => Promise<ActionResult<null>>;
}

const ContentContext = createContext<ContentValue | null>(null);

function toFailure(e: unknown): { ok: false; code: string; message: string } {
  if (e instanceof ApiError) {
    if (e.offline) return { ok: false, code: "offline", message: tr("erros.semConexaoSalvar") };
    return { ok: false, code: e.code, message: e.message };
  }
  return { ok: false, code: "erro", message: tr("erros.erro") };
}

const DECK_FIELDS: ("name" | "description" | "notice")[] = ["name", "description", "notice"];
const CARD_FIELDS: ("title" | "text")[] = ["title", "text"];

export function ContentProvider({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  const [rawCatalog, setCatalog] = useState<DeckInfo[]>(BUNDLED_DECKS);
  /** Produtos que essa conta comprou, segundo o RevenueCat (nunca salvo pelo app) */
  const [owned, setOwned] = useState<Set<string>>(() => new Set());
  const ownedRef = useRef(owned);
  useEffect(() => {
    ownedRef.current = owned;
  }, [owned]);
  /** Catálogo com nomes e descrições no idioma do app, e liberado se foi comprado */
  const catalog = useMemo(
    () =>
      rawCatalog.map((d) => {
        const bought = !!d.storeProductId && owned.has(d.storeProductId);
        return localize(bought && !d.unlocked ? { ...d, unlocked: true } : d, lang, DECK_FIELDS);
      }),
    [rawCatalog, lang, owned]
  );
  /** Cartas oficiais no idioma do app (as do grupo ficam como foram escritas) */
  const localizeCards = useCallback((cards: GameCard[]) => cards.map((c) => localize(c, lang, CARD_FIELDS)), [lang]);
  const [customDecks, setCustomDecks] = useState<CustomDeck[]>([]);
  const [quota, setQuota] = useState<CustomQuota>(DEFAULT_QUOTA);
  const [online, setOnline] = useState(false);
  const [ready, setReady] = useState(false);
  const [mixSelection, setMixSelectionState] = useState<string[]>([]);
  const setMixSelection = useCallback((ids: string[]) => {
    setMixSelectionState(ids);
    writeJson("mix-selection", ids);
  }, []);

  const token = useRef<string | null>(null);
  const memoryCards = useRef(new Map<string, GameCard[]>(Object.entries(BUNDLED_CARDS)));
  const catalogRef = useRef(rawCatalog);
  useEffect(() => {
    catalogRef.current = rawCatalog;
  }, [rawCatalog]);

  /** Garante uma conta anônima (cria na primeira vez que houver internet). */
  const ensureSession = useCallback(async () => {
    if (token.current || !hasApi) return token.current;
    const { token: created } = await api<{ token: string }>("/v1/auth/anonymous", { method: "POST" });
    token.current = created;
    await writeToken(created);
    return created;
  }, []);

  /** Chamada autenticada; se a sessão expirou, cria outra e tenta de novo uma vez. */
  const authed = useCallback(
    async <T,>(path: string, opts: { method?: string; body?: unknown } = {}) => {
      const t = await ensureSession();
      try {
        return await api<T>(path, { ...opts, token: t });
      } catch (e) {
        if (e instanceof ApiError && e.code === "sem_sessao") {
          token.current = null;
          await writeToken(null);
          return api<T>(path, { ...opts, token: await ensureSession() });
        }
        throw e;
      }
    },
    [ensureSession]
  );

  const saveCustom = useCallback((decks: CustomDeck[], q?: CustomQuota) => {
    setCustomDecks(decks);
    writeJson("custom-decks", decks);
    if (q) {
      setQuota(q);
      writeJson("custom-quota", q);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!hasApi) return;
    try {
      await ensureSession();
      const [{ decks }, mine] = await Promise.all([
        api<{ decks: DeckInfo[] }>("/v1/decks", { token: token.current }),
        authed<{ decks: CustomDeck[]; quota: CustomQuota }>("/v1/me/decks"),
      ]);
      setCatalog(decks);
      writeJson("catalog", decks);
      saveCustom(mine.decks, mine.quota);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, [authed, ensureSession, saveCustom]);

  // ---- Compras na loja ----

  /** Se houver servidor, ele também registra as compras (pros baralhos próprios). Sem servidor, nada a fazer. */
  const syncPurchases = useCallback(async () => {
    if (!hasApi) return;
    try {
      const res = await authed<{ quota: CustomQuota }>("/v1/me/purchases/sync", { method: "POST" });
      setQuota(res.quota);
      writeJson("custom-quota", res.quota);
      await refresh();
    } catch {
      // O baralho já abriu pelo RevenueCat; o servidor tenta de novo na próxima vez
    }
  }, [authed, refresh]);

  // O que essa conta já comprou: pergunta ao RevenueCat ao abrir e escuta mudanças
  useEffect(() => {
    if (!store.storeAvailable) return;
    store.ownedProducts().then((o) => o && setOwned(o));
    return store.onOwnedChange(setOwned);
  }, []);

  const priceOf = useCallback(async (storeProductId: string) => store.storePrice(storeProductId), []);

  const purchase = useCallback(
    async (storeProductId: string): Promise<store.BuyResult> => {
      const result = await store.buy(storeProductId);
      if (result.ok && result.owned) {
        setOwned(result.owned);
        syncPurchases();
      }
      return result;
    },
    [syncPurchases]
  );

  const restorePurchases = useCallback(async (): Promise<ActionResult<null>> => {
    const restored = await store.restore();
    if (!restored) return { ok: false, code: "loja", message: tr("erros.lojaFora") };
    setOwned(restored);
    syncPurchases();
    return { ok: true, value: null };
  }, [syncPurchases]);

  // Primeira abertura: lê o cache do aparelho e depois tenta atualizar pelo servidor
  useEffect(() => {
    (async () => {
      const [savedToken, savedCatalog, savedCustom, savedQuota, savedMix] = await Promise.all([
        readToken(),
        readJson<DeckInfo[]>("catalog"),
        readJson<CustomDeck[]>("custom-decks"),
        readJson<CustomQuota>("custom-quota"),
        readJson<string[]>("mix-selection"),
      ]);
      if (savedMix) setMixSelectionState(savedMix);
      token.current = savedToken;
      if (savedCatalog?.length) setCatalog(savedCatalog);
      if (savedCustom) setCustomDecks(savedCustom);
      if (savedQuota) setQuota(savedQuota);
      setReady(true);
      refresh();
    })();
  }, [refresh]);

  /** Um baralho só (oficial ou próprio) */
  const metaOf = useCallback(
    (routeId: string): DeckMeta | null => {
      if (isCustomDeckId(routeId)) {
        const d = customDecks.find((x) => x.id === customDeckIdFromRoute(routeId));
        return d
          ? { id: routeId, name: d.name, description: tr("comum.baralhoDoGrupo"), color: d.color, notice: null, isCustom: true, unlocked: true, cardCount: d.cards.length }
          : null;
      }
      const d = catalog.find((x) => x.id === routeId);
      return d
        ? { id: d.id, name: d.name, description: d.description, color: d.color, notice: d.notice, isCustom: false, unlocked: d.unlocked, cardCount: d.cardCount, audience: d.audience }
        : null;
    },
    [catalog, customDecks]
  );

  /** Baralhos da mistura que ainda existem e estão liberados */
  const mixParts = useMemo(
    () => mixSelection.map((id) => metaOf(id)).filter((m): m is DeckMeta => !!m && m.unlocked),
    [mixSelection, metaOf]
  );

  const getDeckMeta = useCallback(
    (routeId: string): DeckMeta | null => {
      if (routeId !== MIX_DECK_ID) return metaOf(routeId);
      if (mixParts.length < 2) return null;
      return {
        id: MIX_DECK_ID,
        name: tr("comum.mistura"),
        description: mixParts.map((m) => m.name).join(", "),
        color: MIX_COLOR,
        notice: mixParts.map((m) => m.notice).filter(Boolean).join(" ") || null,
        isCustom: false,
        unlocked: true,
        cardCount: mixParts.reduce((n, m) => n + m.cardCount, 0),
      };
    },
    [metaOf, mixParts, lang]
  );

  const peekOne = useCallback(
    (routeId: string) => {
      if (isCustomDeckId(routeId)) {
        return customDecks.find((x) => x.id === customDeckIdFromRoute(routeId))?.cards ?? null;
      }
      return memoryCards.current.get(routeId) ?? null;
    },
    [customDecks]
  );

  /** Junta as cartas da mistura, cada uma marcada com a cor do seu baralho, sem repetir */
  const combine = useCallback(
    (lists: { color: string; cards: GameCard[] }[]) => {
      const seen = new Set<string>();
      const out: GameCard[] = [];
      for (const { color, cards } of lists) {
        for (const c of cards) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          out.push({ ...c, deckColor: color });
        }
      }
      return out;
    },
    []
  );

  const peekCards = useCallback(
    (routeId: string) => {
      if (routeId !== MIX_DECK_ID) {
        const cards = peekOne(routeId);
        return cards ? localizeCards(cards) : null;
      }
      if (mixParts.length < 2) return null;
      const lists = mixParts.map((m) => ({ color: m.color, cards: peekOne(m.id) }));
      if (lists.some((l) => !l.cards)) return null;
      return localizeCards(combine(lists as { color: string; cards: GameCard[] }[]));
    },
    [peekOne, mixParts, combine, localizeCards]
  );

  /**
   * Cartas de um baralho: memória → cache do aparelho (se estiver em dia) →
   * servidor → cache antigo → conteúdo embutido.
   */
  const loadOne = useCallback(
    async (routeId: string): Promise<GameCard[]> => {
      if (isCustomDeckId(routeId)) {
        const cards = peekOne(routeId);
        if (cards) return cards;
        throw new ApiError(404, "baralho_nao_encontrado", tr("erros.baralho_nao_encontrado"));
      }
      const info = catalogRef.current.find((d) => d.id === routeId);
      const fromBundle = () => {
        if (BUNDLED_CARDS[routeId]) return BUNDLED_CARDS[routeId];
        const sealed = SEALED[routeId];
        const bought = !!info?.storeProductId && ownedRef.current.has(info.storeProductId);
        return sealed && (bought || info?.unlocked) ? openSealed(routeId, sealed) : null;
      };
      // Sem servidor: tudo sai do que veio no app (sem gastar requisição)
      if (!hasApi) {
        const cards = fromBundle();
        if (cards) {
          memoryCards.current.set(routeId, cards);
          return cards;
        }
        throw new ApiError(403, "baralho_bloqueado", tr("erros.baralho_bloqueado"));
      }
      const cached = await readJson<CachedCards>(`cards:${routeId}`);
      if (cached && info && cached.updatedAt === info.updatedAt) {
        memoryCards.current.set(routeId, cached.cards);
        return cached.cards;
      }
      try {
        const res = await api<{ updatedAt: string; cards: GameCard[] }>(`/v1/decks/${routeId}/cards`, {
          token: await ensureSession().catch(() => token.current),
        });
        memoryCards.current.set(routeId, res.cards);
        writeJson(`cards:${routeId}`, { updatedAt: info?.updatedAt ?? res.updatedAt, cards: res.cards });
        setOnline(true);
        return res.cards;
      } catch (e) {
        if (e instanceof ApiError && !e.offline) throw e; // ex.: baralho bloqueado
        setOnline(false);
        const fallback = cached?.cards ?? fromBundle();
        if (fallback) {
          memoryCards.current.set(routeId, fallback);
          return fallback;
        }
        throw e instanceof ApiError ? e : new ApiError(0, "offline", tr("erros.offline"));
      }
    },
    [ensureSession, peekOne]
  );

  /** Na mistura, carrega cada baralho; os que falharem (ex.: sem internet) ficam de fora */
  const loadCards = useCallback(
    async (routeId: string): Promise<GameCard[]> => {
      if (routeId !== MIX_DECK_ID) return localizeCards(await loadOne(routeId));
      if (mixParts.length < 2) throw new ApiError(404, "mistura_vazia", tr("erros.escolhaDois"));
      const results = await Promise.allSettled(mixParts.map((m) => loadOne(m.id)));
      const lists = mixParts.flatMap((m, i) => {
        const r = results[i];
        return r.status === "fulfilled" ? [{ color: m.color, cards: r.value }] : [];
      });
      if (!lists.length) {
        const first = results.find((r) => r.status === "rejected");
        throw first && first.status === "rejected" && first.reason instanceof ApiError
          ? first.reason
          : new ApiError(0, "offline", tr("erros.offline"));
      }
      return localizeCards(combine(lists));
    },
    [loadOne, mixParts, combine, localizeCards]
  );

  // ---- Baralhos próprios (sempre salvos no servidor, que controla os limites) ----

  const createDeck = useCallback(
    async (name: string, color: string): Promise<ActionResult<CustomDeck>> => {
      try {
        const { deck } = await authed<{ deck: CustomDeck }>("/v1/me/decks", { method: "POST", body: { name, color } });
        saveCustom([...customDecks, deck], { ...quota, used: quota.used + 1 });
        return { ok: true, value: deck };
      } catch (e) {
        if (e instanceof ApiError && e.data.quota) {
          setQuota(e.data.quota as CustomQuota);
        }
        return toFailure(e);
      }
    },
    [authed, customDecks, quota, saveCustom]
  );

  const updateDeck = useCallback(
    async (deckId: string, data: { name?: string; color?: string }): Promise<ActionResult<null>> => {
      try {
        await authed(`/v1/me/decks/${deckId}`, { method: "PATCH", body: data });
        saveCustom(customDecks.map((d) => (d.id === deckId ? { ...d, ...data } : d)));
        return { ok: true, value: null };
      } catch (e) {
        return toFailure(e);
      }
    },
    [authed, customDecks, saveCustom]
  );

  const deleteDeck = useCallback(
    async (deckId: string): Promise<ActionResult<null>> => {
      try {
        await authed(`/v1/me/decks/${deckId}`, { method: "DELETE" });
        saveCustom(
          customDecks.filter((d) => d.id !== deckId),
          { ...quota, used: Math.max(0, quota.used - 1) }
        );
        return { ok: true, value: null };
      } catch (e) {
        return toFailure(e);
      }
    },
    [authed, customDecks, quota, saveCustom]
  );

  const addCard = useCallback(
    async (deckId: string, card: CardInput): Promise<ActionResult<GameCard>> => {
      try {
        const { card: created } = await authed<{ card: GameCard }>(`/v1/me/decks/${deckId}/cards`, { method: "POST", body: card });
        saveCustom(customDecks.map((d) => (d.id === deckId ? { ...d, cards: [...d.cards, created] } : d)));
        return { ok: true, value: created };
      } catch (e) {
        return toFailure(e);
      }
    },
    [authed, customDecks, saveCustom]
  );

  const updateCard = useCallback(
    async (deckId: string, cardId: string, card: Partial<CardInput>): Promise<ActionResult<GameCard>> => {
      try {
        const { card: updated } = await authed<{ card: GameCard }>(`/v1/me/decks/${deckId}/cards/${cardId}`, {
          method: "PATCH",
          body: card,
        });
        saveCustom(
          customDecks.map((d) => (d.id === deckId ? { ...d, cards: d.cards.map((c) => (c.id === cardId ? updated : c)) } : d))
        );
        return { ok: true, value: updated };
      } catch (e) {
        return toFailure(e);
      }
    },
    [authed, customDecks, saveCustom]
  );

  const deleteCard = useCallback(
    async (deckId: string, cardId: string): Promise<ActionResult<null>> => {
      try {
        await authed(`/v1/me/decks/${deckId}/cards/${cardId}`, { method: "DELETE" });
        saveCustom(customDecks.map((d) => (d.id === deckId ? { ...d, cards: d.cards.filter((c) => c.id !== cardId) } : d)));
        return { ok: true, value: null };
      } catch (e) {
        return toFailure(e);
      }
    },
    [authed, customDecks, saveCustom]
  );

  const value = useMemo(
    () => ({
      catalog,
      customDecks,
      quota,
      online,
      ready,
      refresh,
      getDeckMeta,
      mixSelection,
      setMixSelection,
      peekCards,
      loadCards,
      createDeck,
      updateDeck,
      deleteDeck,
      addCard,
      updateCard,
      deleteCard,
      storeAvailable: store.storeAvailable,
      priceOf,
      purchase,
      restorePurchases,
    }),
    [catalog, customDecks, quota, online, ready, refresh, getDeckMeta, mixSelection, setMixSelection, peekCards, loadCards, createDeck, updateDeck, deleteDeck, addCard, updateCard, deleteCard, priceOf, purchase, restorePurchases]
  );

  return <ContentContext.Provider value={value}>{children}</ContentContext.Provider>;
}

export function useContent() {
  const ctx = useContext(ContentContext);
  if (!ctx) throw new Error("useContent precisa estar dentro de <ContentProvider>");
  return ctx;
}

/** Carrega as cartas de um baralho pra uma tela (com estado de carregando/erro). */
export function useDeckCards(routeId: string | undefined) {
  const { peekCards, loadCards } = useContent();
  const initial = routeId ? peekCards(routeId) : null;
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; cards: GameCard[]; error?: ApiError }>(
    initial ? { status: "ready", cards: initial } : { status: "loading", cards: [] }
  );

  useEffect(() => {
    if (!routeId) return;
    let alive = true;
    loadCards(routeId)
      .then((cards) => alive && setState({ status: "ready", cards }))
      .catch((error) => alive && setState({ status: "error", cards: [], error }));
    return () => {
      alive = false;
    };
  }, [routeId, loadCards]);

  return state;
}
