import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { GameOver, PlayerStats, VoteTitle } from "../../../components/GameOver";
import { CardBack } from "../../../components/PlayingCard";
import { ScreenView } from "../../../components/ScreenView";
import { SwipeCard, SwipeCardHandle } from "../../../components/SwipeCard";
import { VoteCard } from "../../../components/VoteCard";
import { useContent, useDeckCards } from "../../../context/ContentContext";
import { useGame } from "../../../context/GameContext";
import { useT } from "../../../context/LanguageContext";
import { plural } from "../../../lib/i18n";
import { useCardFeedback } from "../../../hooks/useCardFeedback";
import { GameCard, isVoteCard, MIX_DECK_ID, VOTE_DECK_ID, voteShare } from "../../../lib/types";
import { colors, fonts, inkOn } from "../../../theme";

const CHIP_SLOT = 50;

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { players, settings } = useGame();
  const { getDeckMeta, mixSelection } = useContent();
  const t = useT();
  const deck = getDeckMeta(id);
  const deckCards = useDeckCards(id);
  const hasVotes =
    id === VOTE_DECK_ID ||
    (id === MIX_DECK_ID && mixSelection.includes(VOTE_DECK_ID)) ||
    (deckCards.cards.length > 0 && deckCards.cards.every(isVoteCard));
  const mixing = settings.mixVotes && !hasVotes;
  const voteCards = useDeckCards(mixing ? VOTE_DECK_ID : undefined);
  const reduceMotion = useReducedMotion();
  const playFeedback = useCardFeedback(settings.sound);

  /**
   * Embaralha e dá a mesma quantidade de cartas pra cada jogador. As de votação vêm por fora
   * (~1 a cada 5) e não gastam a vez de ninguém, então ninguém fica com menos desafios.
   */
  const deal = (source: GameCard[], votes: GameCard[]): GameCard[] => {
    const n = Math.max(1, players.length);
    const challenges = source.filter((c) => !isVoteCard(c));
    const ownVotes = source.filter(isVoteCard);
    // Baralho só de votação: todas as cartas são votações
    if (!challenges.length) return shuffle(ownVotes).slice(0, Math.max(1, settings.perPlayer) * n);
    const per = Math.max(1, Math.min(settings.perPlayer, Math.floor(challenges.length / n)));
    const picked = shuffle(challenges).slice(0, per * n);
    // Votações: as que já estão na mistura, ou as do "Quem é mais provável" se "misturar votações" estiver ligado
    const inSource = new Set(source.map((c) => c.id));
    const pool = ownVotes.length ? ownVotes : mixing ? votes.filter((c) => !inSource.has(c.id)) : [];
    const k = Math.min(voteShare(picked.length), pool.length);
    return shuffle([...picked, ...shuffle(pool).slice(0, k)]);
  };
  const ready = deckCards.status === "ready" && (!mixing || voteCards.status !== "loading");
  const emptyStats = () => Object.fromEntries(players.map((p) => [p.id, { score: 0, done: 0, turns: 0, likely: 0, drinks: 0 }]));

  const [cards, setCards] = useState<GameCard[]>(() => (ready ? deal(deckCards.cards, voteCards.cards) : []));
  const [index, setIndex] = useState(0);
  const [stats, setStats] = useState<Record<string, PlayerStats>>(emptyStats);
  const [titles, setTitles] = useState<VoteTitle[]>([]);
  const [gameOver, setGameOver] = useState(false);
  /** Enquanto a carta voa, os botões ficam travados */
  const [flying, setFlying] = useState(false);

  const cardRef = useRef<SwipeCardHandle>(null);
  const chipsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  /** De quem é a vez: só cartas de desafio/pergunta gastam a vez (votação é de todo mundo) */
  const turnIndex = useMemo(() => {
    if (!players.length) return 0;
    let turns = 0;
    for (let i = 0; i < index && i < cards.length; i++) if (!isVoteCard(cards[i])) turns++;
    return turns % players.length;
  }, [cards, index, players.length]);
  const player = players[turnIndex];
  const card = cards[index];
  const isVote = !!card && isVoteCard(card);
  const doses = settings.withDrinks && card ? card.doses : null;

  // Se as cartas chegaram depois da tela abrir, distribui agora
  if (ready && cards.length === 0 && deckCards.cards.length > 0) {
    setCards(deal(deckCards.cards, voteCards.cards));
  }

  useEffect(() => {
    chipsRef.current?.scrollTo({ x: Math.max(0, (turnIndex - 3) * CHIP_SLOT), animated: !reduceMotion });
  }, [turnIndex, reduceMotion]);

  if (!deck || players.length < 2 || deckCards.status === "error") return <Redirect href="/" />;

  // Na mistura, cada carta vem com a cor do seu baralho
  const background = isVote ? colors.roxo : (card?.deckColor ?? deck.color);
  const ink = inkOn(background);

  if (cards.length === 0) {
    return (
      <ScreenView background={deck.color} statusBar={ink === colors.branco ? "light" : "dark"}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, color: ink }}>{t("jogo.embaralhando")}</Text>
        </View>
      </ScreenView>
    );
  }

  const next = () => {
    setFlying(false);
    if (index >= cards.length - 1) setGameOver(true);
    else setIndex(index + 1);
  };

  const handleFlingStart = () => {
    setFlying(true);
    playFeedback();
  };

  const handleDecided = (completed: boolean) => {
    if (!card) return;
    setStats((prev) => {
      const s = prev[player.id];
      return {
        ...prev,
        [player.id]: {
          ...s,
          score: s.score + (completed ? card.points : 0),
          done: s.done + (completed ? 1 : 0),
          turns: s.turns + 1,
          drinks: s.drinks + (!completed && settings.withDrinks ? (card.doses ?? 0) : 0),
        },
      };
    });
    next();
  };

  /** Votação: com bebida, o escolhido bebe; sem bebida, ganha 1 de "mais provável". Sempre ganha o título no placar. */
  const handleVote = (chosenId: string) => {
    if (!card) return;
    playFeedback();
    if (!settings.withDrinks) {
      setStats((prev) => ({ ...prev, [chosenId]: { ...prev[chosenId], likely: prev[chosenId].likely + 1 } }));
    } else {
      const doses = card.doses ?? 1;
      setStats((prev) => ({ ...prev, [chosenId]: { ...prev[chosenId], drinks: prev[chosenId].drinks + doses } }));
    }
    setTitles((prev) => [...prev, { text: card.text, playerId: chosenId }]);
    next();
  };

  if (gameOver) {
    return (
      <GameOver
        players={players}
        stats={stats}
        titles={titles}
        withDrinks={settings.withDrinks}
        deckName={deck.name}
        onPlayAgain={() => router.dismissTo("/")}
        onBack={() => router.back()}
      />
    );
  }

  const progress = (index + 1) / cards.length;
  const isLastCard = index >= cards.length - 1;
  const dim = ink === colors.branco ? "rgba(255,255,255,0.25)" : "rgba(17,17,17,0.15)";

  return (
    <ScreenView background={background} statusBar={ink === colors.branco ? "light" : "dark"}>
      {/* Topo: sair e progresso */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Pressable onPress={() => setGameOver(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("jogo.encerrarA11y")}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: ink }}>{t("jogo.encerrar")}</Text>
          </Pressable>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: ink }}>
            {t("jogo.progresso", { n: index + 1, total: cards.length })}
          </Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: cards.length, now: index + 1 }}
          style={{ height: 4, borderRadius: 4, backgroundColor: dim, marginTop: 10 }}
        >
          <View style={{ height: 4, borderRadius: 4, width: `${progress * 100}%`, backgroundColor: ink }} />
        </View>
      </View>

      {/* Fichas: a da vez em destaque */}
      <ScrollView
        ref={chipsRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginTop: 14 }}
        contentContainerStyle={{ paddingHorizontal: 14, alignItems: "flex-end" }}
      >
        {players.map((p, i) => {
          const active = !isVote && i === turnIndex;
          return (
            <View key={p.id} style={{ width: CHIP_SLOT, alignItems: "center", opacity: active || isVote ? 1 : 0.5 }}>
              <Chip color={p.color} label={p.name[0].toUpperCase()} size={active ? 40 : 30} active={active} />
              <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: ink, marginTop: 4 }}>{stats[p.id]?.score ?? 0}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12 }}>
        {isVote && card ? (
          <VoteCard key={`${index}-${card.id}`} card={card} players={players} withDrinks={settings.withDrinks} onChosen={handleVote} />
        ) : (
          <>
            <Text
              style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: ink, marginBottom: 10 }}
              accessibilityLiveRegion="polite"
              numberOfLines={1}
            >
              {t("jogo.vezDe", { nome: player.name })}
            </Text>

            {/* Monte por baixo + carta da vez */}
            <View style={{ flex: 1, marginBottom: 16 }}>
              {!isLastCard ? (
                <View style={{ position: "absolute", top: 12, bottom: -12, left: 12, right: 12, opacity: 0.5 }}>
                  <CardBack color={colors.preto} />
                </View>
              ) : null}
              {card ? (
                <SwipeCard
                  key={`${index}-${card.id}`}
                  ref={cardRef}
                  card={card}
                  doses={doses}
                  accent={background === colors.preto ? colors.roxo : background}
                  reduceMotion={!!reduceMotion}
                  onFlingStart={handleFlingStart}
                  onDecided={handleDecided}
                />
              ) : null}
            </View>

            {/* Botões na mesma direção do gesto: passou à esquerda, cumpriu à direita */}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button
                style={{ flex: 1 }}
                variant="branco"
                label={t("jogo.passou")}
                detail={doses ? plural(t, doses, "jogo.dose", "jogo.doses") : undefined}
                onPress={() => cardRef.current?.fling(false)}
                disabled={flying}
                testID="passou"
              />
              <Button
                style={{ flex: 1 }}
                variant="preto"
                label={t("jogo.cumpriu")}
                detail={card ? `+${card.points}` : undefined}
                onPress={() => cardRef.current?.fling(true)}
                disabled={flying}
                testID="cumpriu"
              />
            </View>
            {index === 0 ? (
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.body, fontSize: 11, lineHeight: 15, color: ink, opacity: 0.5, textAlign: "center", marginTop: 6 }}>
                {t("jogo.dicaArrastar")}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </ScreenView>
  );
}
