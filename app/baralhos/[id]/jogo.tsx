import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ComponentRef, useEffect, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { CardBack } from "../../../components/PlayingCard";
import { SwipeCard, SwipeCardHandle } from "../../../components/SwipeCard";
import { useCardFeedback } from "../../../hooks/useCardFeedback";
import { ScreenView } from "../../../components/ScreenView";
import { Player, useGame } from "../../../context/GameContext";
import { useContent, useDeckCards } from "../../../context/ContentContext";
import { GameCard } from "../../../lib/types";
import { colors, fonts } from "../../../theme";

const FEEDBACK_FORM_URL = "https://tally.so/r/obBZlM";
const CHIP_SLOT = 50;

interface PlayerStats {
  score: number;
  done: number;
  turns: number;
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Ranking({
  players,
  stats,
  onPlayAgain,
  onChangeDeck,
}: {
  players: Player[];
  stats: Record<string, PlayerStats>;
  onPlayAgain: () => void;
  onChangeDeck: () => void;
}) {
  const ranked = [...players].sort((a, b) => stats[b.id].score - stats[a.id].score);
  const topScore = stats[ranked[0].id].score;

  return (
    <ScreenView background={colors.mesa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24, flexGrow: 1 }}>
        <Text style={{ fontFamily: fonts.slab, fontSize: 38, lineHeight: 44, color: colors.tinta }}>Fim de jogo</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.tinta, marginTop: 4, marginBottom: 24 }}>
          {topScore > 0
            ? `${ranked
                .filter((p) => stats[p.id].score === topScore)
                .map((p) => p.name)
                .join(" e ")} levou a noite.`
            : "Ninguém pontuou dessa vez."}
        </Text>

        {ranked.map((p, i) => {
          const s = stats[p.id];
          const isTop = s.score === topScore && topScore > 0;
          return (
            <View
              key={p.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingVertical: 12,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: "rgba(26,20,16,0.15)",
              }}
            >
              <Text style={{ width: 26, fontFamily: fonts.slab, fontSize: 18, color: colors.tintaSuave }}>{i + 1}</Text>
              <Chip color={p.color} label={p.name[0].toUpperCase()} size={isTop ? 52 : 40} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: isTop ? fonts.slab : fonts.bodyBlack, fontSize: isTop ? 22 : 18, color: colors.tinta }}>
                  {p.name}
                </Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.tintaSuave }}>
                  Cumpriu {s.done} de {s.turns}
                </Text>
              </View>
              <Text style={{ fontFamily: fonts.slab, fontSize: isTop ? 30 : 22, color: colors.tinta }}>
                {s.score}
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14 }}> pts</Text>
              </Text>
            </View>
          );
        })}

        <View style={{ flex: 1, minHeight: 24 }} />
        <View style={{ gap: 12 }}>
          <Button label="Jogar de novo" size="lg" onPress={onPlayAgain} testID="jogar-de-novo" />
          <Button label="Trocar baralho" variant="contorno" onPress={onChangeDeck} />
          <Pressable onPress={() => Linking.openURL(FEEDBACK_FORM_URL)} style={{ alignSelf: "center", padding: 10 }} accessibilityRole="link">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tinta, textDecorationLine: "underline" }}>
              Contar o que achou do jogo
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenView>
  );
}

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { players, settings } = useGame();
  const { getDeckMeta } = useContent();
  const deck = getDeckMeta(id);
  const deckCards = useDeckCards(id);
  const reduceMotion = useReducedMotion();
  const playFeedback = useCardFeedback(settings.sound);

  const dealFrom = (source: GameCard[]): GameCard[] => shuffle(source).slice(0, Math.max(1, settings.rounds));
  const dealCards = () => dealFrom(deckCards.cards);
  const emptyStats = () => Object.fromEntries(players.map((p) => [p.id, { score: 0, done: 0, turns: 0 }]));

  const [cards, setCards] = useState<GameCard[]>(dealCards);
  const [index, setIndex] = useState(0);
  const [stats, setStats] = useState<Record<string, PlayerStats>>(emptyStats);
  const [gameOver, setGameOver] = useState(false);
  /** Enquanto a carta voa, os botões ficam travados */
  const [flying, setFlying] = useState(false);

  const cardRef = useRef<SwipeCardHandle>(null);
  const chipsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const turnIndex = players.length ? index % players.length : 0;
  const player = players[turnIndex];
  const card = cards[index];
  const doses = settings.withDrinks && card ? card.doses : null;

  // Se as cartas chegaram depois da tela abrir, distribui agora
  if (deckCards.status === "ready" && cards.length === 0 && deckCards.cards.length > 0) {
    setCards(dealFrom(deckCards.cards));
  }

  useEffect(() => {
    chipsRef.current?.scrollTo({ x: Math.max(0, (turnIndex - 3) * CHIP_SLOT), animated: !reduceMotion });
  }, [turnIndex, reduceMotion]);

  if (!deck || players.length < 2 || deckCards.status === "error") return <Redirect href="/baralhos" />;
  if (cards.length === 0) {
    return (
      <ScreenView background={colors.feltro} statusBar="light">
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: fonts.slab, fontSize: 22, color: colors.louca }}>Embaralhando…</Text>
        </View>
      </ScreenView>
    );
  }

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
          score: s.score + (completed ? card.points : 0),
          done: s.done + (completed ? 1 : 0),
          turns: s.turns + 1,
        },
      };
    });
    setFlying(false);
    if (index >= cards.length - 1) setGameOver(true);
    else setIndex(index + 1);
  };

  const restart = () => {
    setCards(dealCards());
    setIndex(0);
    setStats(emptyStats());
    setGameOver(false);
  };

  if (gameOver) {
    return (
      <Ranking players={players} stats={stats} onPlayAgain={restart} onChangeDeck={() => router.dismissTo("/baralhos")} />
    );
  }

  const progress = (index + 1) / cards.length;
  const isLastCard = index >= cards.length - 1;

  return (
    <ScreenView background={colors.feltro} statusBar="light">
      {/* Topo: sair e progresso */}
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Pressable onPress={() => setGameOver(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Encerrar partida e ver o placar">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.louca, opacity: 0.7 }}>Encerrar</Text>
          </Pressable>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.louca, opacity: 0.7 }}>
            {index + 1} de {cards.length}
          </Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: cards.length, now: index + 1 }}
          style={{ height: 3, borderRadius: 2, backgroundColor: "rgba(251,250,247,0.12)", marginTop: 10 }}
        >
          <View style={{ height: 3, borderRadius: 2, width: `${progress * 100}%`, backgroundColor: colors.louca, opacity: 0.6 }} />
        </View>
      </View>

      {/* Fichas: só a da vez aparece inteira */}
      <ScrollView
        ref={chipsRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginTop: 16 }}
        contentContainerStyle={{ paddingHorizontal: 14, alignItems: "flex-end" }}
      >
        {players.map((p, i) => {
          const active = i === turnIndex;
          return (
            <View key={p.id} style={{ width: CHIP_SLOT, alignItems: "center", opacity: active ? 1 : 0.4 }}>
              <Chip color={p.color} label={p.name[0].toUpperCase()} size={active ? 38 : 30} active={active} />
              <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.louca, marginTop: 4 }}>
                {stats[p.id]?.score ?? 0}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 12 }}>
        <Text
          style={{ fontFamily: fonts.slab, fontSize: 24, color: colors.louca, marginBottom: 14 }}
          accessibilityLiveRegion="polite"
          numberOfLines={1}
        >
          Vez de {player.name}
        </Text>

        {/* Monte por baixo + carta da vez */}
        <View style={{ flex: 1, marginBottom: 18 }}>
          {!isLastCard ? (
            <View style={{ position: "absolute", top: 12, bottom: -12, left: 12, right: 12, opacity: 0.55 }}>
              <CardBack color={deck.color} />
            </View>
          ) : null}
          {card ? (
            <SwipeCard
              key={`${index}-${card.id}`}
              ref={cardRef}
              card={card}
              doses={doses}
              accent={deck.color}
              reduceMotion={!!reduceMotion}
              onFlingStart={handleFlingStart}
              onDecided={handleDecided}
            />
          ) : null}
        </View>

        {/* Botões na mesma direção do gesto: passou à esquerda, cumpriu à direita */}
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Button
            style={{ flex: 1 }}
            variant="contorno-claro"
            label="Passou"
            detail={doses ? `${doses} ${doses === 1 ? "dose" : "doses"}` : undefined}
            onPress={() => cardRef.current?.fling(false)}
            disabled={flying}
            testID="passou"
          />
          <Button
            style={{ flex: 1 }}
            variant="mesa"
            label="Cumpriu"
            detail={card ? `+${card.points}` : undefined}
            onPress={() => cardRef.current?.fling(true)}
            disabled={flying}
            testID="cumpriu"
          />
        </View>
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.louca, opacity: index === 0 ? 0.55 : 0, textAlign: "center", marginTop: 10, marginBottom: 4 }}>
          Também dá pra arrastar a carta pro lado.
        </Text>
      </View>
    </ScreenView>
  );
}
