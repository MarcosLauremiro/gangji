import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import bundled from "../data/bundled-content.json";
import { api, ApiError, hasApi } from "../lib/api";
import { readJson, readToken, writeJson, writeToken } from "../lib/storage";
import {
  CustomDeck,
  customDeckIdFromRoute,
  CustomQuota,
  DeckInfo,
  GameCard,
  isCustomDeckId,
  MAX_CUSTOM_CARDS,
} from "../lib/types";

const BUNDLED_DECKS = bundled.decks as DeckInfo[];
const BUNDLED_CARDS = bundled.cards as Record<string, GameCard[]>;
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
  /** Cartas já carregadas na memória (sem esperar) */
  peekCards: (routeId: string) => GameCard[] | null;
  loadCards: (routeId: string) => Promise<GameCard[]>;
  createDeck: (name: string, color: string) => Promise<ActionResult<CustomDeck>>;
  updateDeck: (deckId: string, data: { name?: string; color?: string }) => Promise<ActionResult<null>>;
  deleteDeck: (deckId: string) => Promise<ActionResult<null>>;
  addCard: (deckId: string, card: CardInput) => Promise<ActionResult<GameCard>>;
  updateCard: (deckId: string, cardId: string, card: Partial<CardInput>) => Promise<ActionResult<GameCard>>;
  deleteCard: (deckId: string, cardId: string) => Promise<ActionResult<null>>;
}

const ContentContext = createContext<ContentValue | null>(null);

function toFailure(e: unknown): { ok: false; code: string; message: string } {
  if (e instanceof ApiError) {
    if (e.offline) return { ok: false, code: "offline", message: "Sem conexão. Conecte-se à internet pra salvar." };
    return { ok: false, code: e.code, message: e.message };
  }
  return { ok: false, code: "erro", message: "Algo deu errado. Tente de novo." };
}

export function ContentProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<DeckInfo[]>(BUNDLED_DECKS);
  const [customDecks, setCustomDecks] = useState<CustomDeck[]>([]);
  const [quota, setQuota] = useState<CustomQuota>(DEFAULT_QUOTA);
  const [online, setOnline] = useState(false);
  const [ready, setReady] = useState(false);

  const token = useRef<string | null>(null);
  const memoryCards = useRef(new Map<string, GameCard[]>(Object.entries(BUNDLED_CARDS)));
  const catalogRef = useRef(catalog);
  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);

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

  // Primeira abertura: lê o cache do aparelho e depois tenta atualizar pelo servidor
  useEffect(() => {
    (async () => {
      const [savedToken, savedCatalog, savedCustom, savedQuota] = await Promise.all([
        readToken(),
        readJson<DeckInfo[]>("catalog"),
        readJson<CustomDeck[]>("custom-decks"),
        readJson<CustomQuota>("custom-quota"),
      ]);
      token.current = savedToken;
      if (savedCatalog?.length) setCatalog(savedCatalog);
      if (savedCustom) setCustomDecks(savedCustom);
      if (savedQuota) setQuota(savedQuota);
      setReady(true);
      refresh();
    })();
  }, [refresh]);

  const getDeckMeta = useCallback(
    (routeId: string): DeckMeta | null => {
      if (isCustomDeckId(routeId)) {
        const d = customDecks.find((x) => x.id === customDeckIdFromRoute(routeId));
        return d
          ? { id: routeId, name: d.name, description: "Baralho do seu grupo", color: d.color, notice: null, isCustom: true, unlocked: true, cardCount: d.cards.length }
          : null;
      }
      const d = catalog.find((x) => x.id === routeId);
      return d
        ? { id: d.id, name: d.name, description: d.description, color: d.color, notice: d.notice, isCustom: false, unlocked: d.unlocked, cardCount: d.cardCount }
        : null;
    },
    [catalog, customDecks]
  );

  const peekCards = useCallback(
    (routeId: string) => {
      if (isCustomDeckId(routeId)) {
        return customDecks.find((x) => x.id === customDeckIdFromRoute(routeId))?.cards ?? null;
      }
      return memoryCards.current.get(routeId) ?? null;
    },
    [customDecks]
  );

  /**
   * Cartas de um baralho: memória → cache do aparelho (se estiver em dia) →
   * servidor → cache antigo → conteúdo embutido.
   */
  const loadCards = useCallback(
    async (routeId: string): Promise<GameCard[]> => {
      if (isCustomDeckId(routeId)) {
        const cards = peekCards(routeId);
        if (cards) return cards;
        throw new ApiError(404, "baralho_nao_encontrado", "Baralho não encontrado.");
      }
      const info = catalogRef.current.find((d) => d.id === routeId);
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
        const fallback = cached?.cards ?? BUNDLED_CARDS[routeId];
        if (fallback) {
          memoryCards.current.set(routeId, fallback);
          return fallback;
        }
        throw e instanceof ApiError ? e : new ApiError(0, "offline", "Sem conexão.");
      }
    },
    [ensureSession, peekCards]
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
      peekCards,
      loadCards,
      createDeck,
      updateDeck,
      deleteDeck,
      addCard,
      updateCard,
      deleteCard,
    }),
    [catalog, customDecks, quota, online, ready, refresh, getDeckMeta, peekCards, loadCards, createDeck, updateDeck, deleteDeck, addCard, updateCard, deleteCard]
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
