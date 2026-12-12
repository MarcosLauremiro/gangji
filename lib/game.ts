/**
 * Regras da partida, sem tela: usadas no jogo num celular só e na sala com vários celulares
 * (onde quem criou a sala aplica as jogadas de todo mundo).
 */
import type { PlayerStats, VoteTitle } from "../components/GameOver";
import { GameCard, isVoteCard, voteShare } from "./types";

export function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Embaralha e dá a mesma quantidade de cartas pra cada jogador. As de votação vêm por fora
 * (~1 a cada 5) e não gastam a vez de ninguém, então ninguém fica com menos desafios.
 * `extraVotes`: cartas de "Quem é mais provável" pra misturar quando o baralho não tem votação.
 */
export function deal(source: GameCard[], extraVotes: GameCard[], playerCount: number, perPlayer: number): GameCard[] {
  const n = Math.max(1, playerCount);
  const challenges = source.filter((c) => !isVoteCard(c));
  const ownVotes = source.filter(isVoteCard);
  // Baralho só de votação: todas as cartas são votações
  if (!challenges.length) return shuffle(ownVotes).slice(0, Math.max(1, perPlayer) * n);
  const per = Math.max(1, Math.min(perPlayer, Math.floor(challenges.length / n)));
  const picked = shuffle(challenges).slice(0, per * n);
  const inSource = new Set(source.map((c) => c.id));
  const pool = ownVotes.length ? ownVotes : extraVotes.filter((c) => !inSource.has(c.id));
  const k = Math.min(voteShare(picked.length), pool.length);
  return shuffle([...picked, ...shuffle(pool).slice(0, k)]);
}

/** De quem é a vez na carta `index`: só cartas de desafio/pergunta gastam a vez */
export function turnIndexAt(cards: GameCard[], index: number, playerCount: number): number {
  if (!playerCount) return 0;
  let turns = 0;
  for (let i = 0; i < index && i < cards.length; i++) if (!isVoteCard(cards[i])) turns++;
  return turns % playerCount;
}

export const emptyStats = (ids: string[]): Record<string, PlayerStats> =>
  Object.fromEntries(ids.map((id) => [id, { score: 0, done: 0, turns: 0, likely: 0, drinks: 0 }]));

/** Quem estava na vez cumpriu ou passou a carta */
export function applyDecision(
  stats: Record<string, PlayerStats>,
  playerId: string,
  card: GameCard,
  completed: boolean,
  withDrinks: boolean
): Record<string, PlayerStats> {
  const s = stats[playerId] ?? { score: 0, done: 0, turns: 0, likely: 0, drinks: 0 };
  return {
    ...stats,
    [playerId]: {
      ...s,
      score: s.score + (completed ? card.points : 0),
      done: s.done + (completed ? 1 : 0),
      turns: s.turns + 1,
      drinks: s.drinks + (!completed && withDrinks ? (card.doses ?? 0) : 0),
    },
  };
}

/** A roda escolheu alguém numa votação: com bebida, bebe; sem bebida, ganha 1 de "mais provável" */
export function applyVote(
  stats: Record<string, PlayerStats>,
  titles: VoteTitle[],
  chosenId: string,
  card: GameCard,
  withDrinks: boolean
): { stats: Record<string, PlayerStats>; titles: VoteTitle[] } {
  const s = stats[chosenId] ?? { score: 0, done: 0, turns: 0, likely: 0, drinks: 0 };
  const next = withDrinks ? { ...s, drinks: s.drinks + (card.doses ?? 1) } : { ...s, likely: s.likely + 1 };
  return { stats: { ...stats, [chosenId]: next }, titles: [...titles, { text: card.text, playerId: chosenId }] };
}

/** Quem a maioria escolheu. Empate: quem aparece primeiro na ordem dos jogadores. */
export function tallyVotes(votes: Record<string, string>, order: string[]): string | null {
  const count = new Map<string, number>();
  for (const chosen of Object.values(votes)) count.set(chosen, (count.get(chosen) ?? 0) + 1);
  let best: string | null = null;
  let bestN = 0;
  for (const id of order) {
    const n = count.get(id) ?? 0;
    if (n > bestN) {
      best = id;
      bestN = n;
    }
  }
  return best;
}
