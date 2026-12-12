/**
 * Sala de vários celulares sem Firebase nem tela: formato da sala e como o dono aplica as jogadas.
 * Fica separado pra dar pra testar sem celular.
 */
import type { PlayerStats, VoteTitle } from "../components/GameOver";
import { applyDecision, applyVote, tallyVotes, turnIndexAt } from "./game";
import { GameCard, isVoteCard } from "./types";

export interface RoomPlayer {
  name: string;
  color: string;
  joinedAt: number;
  online?: boolean;
}

export interface RoomGame {
  cards: GameCard[];
  index: number;
  /** Ordem das vezes (ids dos jogadores) */
  order: string[];
  stats: Record<string, PlayerStats>;
  titles: VoteTitle[];
  /** Votos da carta de votação atual: quem votou → em quem */
  votes: Record<string, string>;
  withDrinks: boolean;
}

export interface Room {
  host: string;
  status: "lobby" | "playing" | "over" | "closed";
  deck: { id: string; name: string; color: string } | null;
  players: Record<string, RoomPlayer>;
  game: RoomGame | null;
}

export type Action =
  | { type: "decide"; by: string; index: number; completed: boolean }
  | { type: "vote"; by: string; index: number; chosen: string };

/** O Realtime Database não aceita undefined e some com listas e objetos vazios */
export const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function normalizeRoom(raw: unknown): Room | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<Room> & { game?: Partial<RoomGame> | null };
  const g = r.game;
  return {
    host: r.host ?? "",
    status: r.status ?? "lobby",
    deck: r.deck ?? null,
    players: r.players ?? {},
    game: g
      ? {
          cards: ((Array.isArray(g.cards) ? g.cards : Object.values(g.cards ?? {})) as GameCard[]).map((c) => ({ ...c, doses: c.doses ?? null })),
          index: g.index ?? 0,
          order: Array.isArray(g.order) ? g.order : Object.values(g.order ?? {}),
          stats: g.stats ?? {},
          titles: Array.isArray(g.titles) ? g.titles : Object.values(g.titles ?? {}),
          votes: g.votes ?? {},
          withDrinks: !!g.withDrinks,
        }
      : null,
  };
}

/**
 * O dono aplica uma jogada na sala: devolve o novo estado, ou null se a jogada não vale
 * (carta errada, fora da vez, alguém que não está na partida).
 */
export function processAction(current: Room, action: Action): { status: Room["status"]; game: RoomGame } | null {
  const g = current.game;
  if (current.status !== "playing" || !g || action.index !== g.index) return null;
  const card = g.cards[g.index];
  if (!card) return null;
  const next: RoomGame = { ...g };
  let advance = false;
  if (action.type === "decide" && !isVoteCard(card)) {
    const turnId = g.order[turnIndexAt(g.cards, g.index, g.order.length)];
    const turnOffline = current.players[turnId]?.online === false;
    if (action.by !== turnId && !(action.by === current.host && turnOffline)) return null;
    next.stats = applyDecision(g.stats, turnId, card, action.completed, g.withDrinks);
    advance = true;
  } else if (action.type === "vote" && isVoteCard(card) && g.order.includes(action.by) && g.order.includes(action.chosen)) {
    const votes = { ...g.votes, [action.by]: action.chosen };
    const needed = g.order.filter((id) => current.players[id]?.online !== false);
    if (needed.every((id) => votes[id])) {
      const chosen = tallyVotes(votes, g.order);
      if (chosen) {
        const r = applyVote(g.stats, g.titles, chosen, card, g.withDrinks);
        next.stats = r.stats;
        next.titles = r.titles;
      }
      advance = true;
    } else {
      next.votes = votes;
    }
  } else {
    return null;
  }
  let status: Room["status"] = "playing";
  if (advance) {
    next.votes = {};
    if (g.index >= g.cards.length - 1) status = "over";
    else next.index = g.index + 1;
  }
  return { status, game: next };
}

