import { currentLang, tr } from "../context/LanguageContext";
import { ContentI18n, LANG_LOCALE } from "./i18n";

export type Audience = "todos" | "amigos" | "casal" | "quebra-gelo" | "encontro";
export type Intensity = "leve" | "media" | "quente";

/** Pra quantas pessoas o baralho foi pensado */
export type PlayersFit = "casal" | "galera" | "ambos";

export function playersFit(audience: Audience | undefined): PlayersFit | null {
  if (!audience) return null;
  if (audience === "casal") return "casal";
  if (audience === "quebra-gelo" || audience === "todos") return "ambos";
  return "galera";
}

/** Rótulo curto pra mostrar no baralho: "Pra casal", "Pra galera · 3+", "Casal ou galera" */
export function audienceLabel(audience: Audience | undefined): string | null {
  const fit = playersFit(audience);
  if (fit === "casal") return tr("publico.casal");
  if (fit === "galera") return tr("publico.galera");
  if (fit === "ambos") return tr("publico.ambos");
  return null;
}

/** Textos de um baralho em outro idioma */
export type DeckTexts = { name: string; description: string; notice: string | null };
/** Textos de uma carta em outro idioma */
export type CardTexts = { title: string; text: string };

/** Baralho oficial, como vem do catálogo do servidor. */
export interface DeckInfo {
  id: string;
  name: string;
  description: string;
  color: string;
  audience: Audience;
  intensity: Intensity;
  status: "rascunho" | "em-breve" | "publicado";
  notice: string | null;
  isFree: boolean;
  priceCents: number | null;
  storeProductId: string | null;
  cardCount: number;
  /** A pessoa pode jogar (grátis ou comprado) */
  unlocked: boolean;
  updatedAt: string;
  /** Nome, descrição e aviso em inglês e espanhol */
  i18n?: ContentI18n<DeckTexts>;
}

/** Carta pronta pra jogar (oficial ou do baralho próprio). */
export interface GameCard {
  id: string;
  title: string;
  text: string;
  points: number;
  /** Doses no modo com bebida; null = sem versão com bebida */
  doses: number | null;
  kind?: "desafio" | "pergunta" | "votacao";
  credit?: string | null;
  /** Cor do baralho de origem (só na mistura, pra pintar o fundo da carta) */
  deckColor?: string;
  /** Título e texto em inglês e espanhol (cartas oficiais) */
  i18n?: ContentI18n<CardTexts>;
}

/** Baralho criado pela pessoa. */
export interface CustomDeck {
  id: string;
  name: string;
  color: string;
  updatedAt: string;
  cards: GameCard[];
}

export interface CustomQuota {
  allowed: number;
  used: number;
  maxCardsPerDeck: number;
}

/** Rota da partida com vários baralhos misturados */
export const MIX_DECK_ID = "mistura";
/** Cor da mistura nas telas de configuração */
export const MIX_COLOR = "#111111";

/** Baralhos próprios aparecem nas rotas como "p-<id>" */
export const CUSTOM_PREFIX = "p-";
export const isCustomDeckId = (id: string) => id.startsWith(CUSTOM_PREFIX);
export const customRouteId = (deckId: string) => `${CUSTOM_PREFIX}${deckId}`;
export const customDeckIdFromRoute = (id: string) => id.slice(CUSTOM_PREFIX.length);

/** Limites do plano grátis (o servidor é quem manda; isto é só pra mostrar) */
export const MAX_CUSTOM_CARDS = 25;
/** Preço de referência do baralho extra, em centavos (o real virá da loja) */
export const EXTRA_DECK_PRICE_CENTS = 490;
/** Produto da loja do baralho extra do grupo (consumível: cada compra soma uma vaga) */
export const CUSTOM_SLOT_STORE_ID = "vira.baralho_extra";

export const formatPrice = (cents: number | null) =>
  cents === null ? "" : (cents / 100).toLocaleString(LANG_LOCALE[currentLang()], { style: "currency", currency: "BRL" });

/** Baralho de votação ("Quem é mais provável"), usado também pra misturar votações */
export const VOTE_DECK_ID = "quem-e-mais-provavel";
export const isVoteCard = (card: GameCard) => card.kind === "votacao";

/** Junta votações num baralho: mais ou menos 1 a cada 5 cartas */
export function voteShare(total: number) {
  return total >= 4 ? Math.max(1, Math.round(total / 5)) : 0;
}
