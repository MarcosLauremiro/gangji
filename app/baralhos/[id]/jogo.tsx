import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { CardBack, CardFace } from "../../../components/PlayingCard";
import { ScreenView } from "../../../components/ScreenView";
import { Player, useGame } from "../../../context/GameContext";
import { Card, decks } from "../../../data/decks";
import { colors, fonts } from "../../../theme";

const FEEDBACK_FORM_URL = "https://tally.so/r/obBZlM";
const CHIP_SLOT = 68;
const FLIP_OUT_MS = 160;
const FLIP_IN_MS = 240;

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
  const deck = decks.find((d) => d.id === id);

  const dealCards = (): Card[] => {
    if (!deck) return [];
    const shuffled = shuffle(deck.cards);
    return settings.rounds === "all" ? shuffled : shuffled.slice(0, settings.rounds);
  };
  const emptyStats = () => Object.fromEntries(players.map((p) => [p.id, { score: 0, done: 0, turns: 0 }]));

  const [cards, setCards] = useState<Card[]>(dealCards);
  const [index, setIndex] = useState(0);
  const [stats, setStats] = useState<Record<string, PlayerStats>>(emptyStats);
  const [gameOver, setGameOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(0);
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1200 }, { rotateY: `${rotation.value}deg` }],
  }));

  const chipsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const turnIndex = players.length ? index % players.length : 0;
  const player = players[turnIndex];
  const card = cards[index];

  useEffect(() => {
    chipsRef.current?.scrollTo({ x: Math.max(0, (turnIndex - 2) * CHIP_SLOT), animated: !reduceMotion });
  }, [turnIndex, reduceMotion]);

  const totalDoses = useMemo(() => (settings.withDrinks && card ? card.dose : null), [settings.withDrinks, card]);

  if (!deck || players.length < 2) return <Redirect href="/baralhos" />;

  const finishTurn = (completed: boolean) => {
    if (busy || !card) return;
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

    const isLast = index >= cards.length - 1;
    if (isLast) {
      setGameOver(true);
      return;
    }
    if (reduceMotion) {
      setIndex(index + 1);
      return;
    }
    setBusy(true);
    rotation.value = withTiming(90, { duration: FLIP_OUT_MS, easing: Easing.in(Easing.quad) });
    setTimeout(() => {
      setIndex(index + 1);
      rotation.value = -90;
      rotation.value = withTiming(0, { duration: FLIP_IN_MS, easing: Easing.out(Easing.cubic) });
      setTimeout(() => setBusy(false), FLIP_IN_MS);
    }, FLIP_OUT_MS);
  };

  const restart = () => {
    setCards(dealCards());
    setIndex(0);
    setStats(emptyStats());
    rotation.value = 0;
    setGameOver(false);
  };

  if (gameOver) {
    return (
      <Ranking
        players={players}
        stats={stats}
        onPlayAgain={restart}
        onChangeDeck={() => router.dismissTo("/baralhos")}
      />
    );
  }

  return (
    <ScreenView background={colors.garrafa} statusBar="light">
      {/* Topo: sair e progresso */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 8 }}>
        <Pressable onPress={() => setGameOver(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Encerrar partida e ver o placar">
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.louca }}>Encerrar</Text>
        </Pressable>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.louca, opacity: 0.8 }}>
          Carta {index + 1} de {cards.length}
        </Text>
      </View>

      {/* Fichas dos jogadores */}
      <ScrollView
        ref={chipsRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, marginTop: 14 }}
        contentContainerStyle={{ paddingHorizontal: 14 }}
      >
        {players.map((p, i) => {
          const active = i === turnIndex;
          return (
            <View key={p.id} style={{ width: CHIP_SLOT, alignItems: "center", opacity: active ? 1 : 0.6 }}>
              <View style={{ height: 52, justifyContent: "center" }}>
                <Chip color={p.color} label={p.name[0].toUpperCase()} size={active ? 50 : 38} active={active} />
              </View>
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 12, color: colors.louca, marginTop: 4, maxWidth: CHIP_SLOT - 6 }}>
                {p.name}
              </Text>
              <Text style={{ fontFamily: fonts.slab, fontSize: 14, color: colors.louca }}>{stats[p.id]?.score ?? 0}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 14 }}>
        <Text style={{ fontFamily: fonts.slab, fontSize: 26, color: colors.louca, marginBottom: 14 }} accessibilityLiveRegion="polite">
          Vez de {player.name}
        </Text>

        {/* Monte: dois versos por baixo da carta da vez */}
        <View style={{ flex: 1, marginBottom: 22 }}>
          {index < cards.length - 1 ? (
            <View style={{ position: "absolute", top: 14, bottom: -14, left: 10, right: 10 }}>
              <CardBack color={deck.color} />
            </View>
          ) : null}
          <Animated.View style={[{ flex: 1 }, cardStyle]}>
            {card ? <CardFace title={card.name} text={card.desafio} points={card.points} doses={totalDoses} accent={deck.color} /> : null}
          </Animated.View>
        </View>

        <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
          <Button
            style={{ flex: 1 }}
            variant="mesa"
            label="Cumpriu"
            detail={card ? `+${card.points}` : undefined}
            onPress={() => finishTurn(true)}
            disabled={busy}
            testID="cumpriu"
          />
          <Button
            style={{ flex: 1 }}
            variant="contorno-claro"
            label="Passou"
            detail={totalDoses ? `${totalDoses} ${totalDoses === 1 ? "dose" : "doses"}` : undefined}
            onPress={() => finishTurn(false)}
            disabled={busy}
            testID="passou"
          />
        </View>
      </View>
    </ScreenView>
  );
}
