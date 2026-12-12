import { useRouter } from "expo-router";
import { ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { GameOver } from "../../components/GameOver";
import { CardBack, CardFace } from "../../components/PlayingCard";
import { ScreenView } from "../../components/ScreenView";
import { SwipeCard, SwipeCardHandle } from "../../components/SwipeCard";
import { VoteCard } from "../../components/VoteCard";
import { useGame } from "../../context/GameContext";
import { useLanguage, useT } from "../../context/LanguageContext";
import { useRoom } from "../../context/RoomContext";
import { useCardFeedback } from "../../hooks/useCardFeedback";
import { turnIndexAt } from "../../lib/game";
import { localize, plural } from "../../lib/i18n";
import { isVoteCard } from "../../lib/types";
import { colors, fonts, inkOn } from "../../theme";

const CHIP_SLOT = 50;
const CARD_FIELDS: ("title" | "text")[] = ["title", "text"];

/** Partida em vários celulares: todo mundo vê a mesma carta; só quem está na vez decide. */
export default function RoomGame() {
  const router = useRouter();
  const t = useT();
  const { lang } = useLanguage();
  const { settings } = useGame();
  const { code, room, me, isHost, players: roomPlayers, decide, vote, endGame, backToLobby, leaveRoom } = useRoom();
  const reduceMotion = useReducedMotion();
  const playFeedback = useCardFeedback(settings.sound);
  const cardRef = useRef<SwipeCardHandle>(null);
  const chipsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  /** Carta que este celular já decidiu ou votou (esperando o dono aplicar) */
  const [sentIndex, setSentIndex] = useState<number | null>(null);
  /** Carta que está voando pra fora (trava os botões até a próxima) */
  const [flyingIndex, setFlyingIndex] = useState<number | null>(null);

  const game = room?.game ?? null;
  const index = game?.index ?? 0;
  const rawCard = game?.cards[index];
  const card = useMemo(() => (rawCard ? localize(rawCard, lang, CARD_FIELDS) : undefined), [rawCard, lang]);
  const players = useMemo(
    () => (game?.order ?? []).map((id) => roomPlayers.find((p) => p.id === id) ?? { id, name: "?", color: colors.branco, online: false }),
    [game?.order, roomPlayers]
  );
  const turnIndex = game ? turnIndexAt(game.cards, index, game.order.length) : 0;
  const turnPlayer = players[turnIndex];
  const isVote = !!card && isVoteCard(card);
  const myTurn = !!turnPlayer && (turnPlayer.id === me || (isHost && !turnPlayer.online));
  const waiting = sentIndex === index;
  const flying = flyingIndex === index;
  const votesIn = Object.keys(game?.votes ?? {}).length;
  const voters = players.filter((p) => p.online).length;

  useEffect(() => {
    chipsRef.current?.scrollTo({ x: Math.max(0, (turnIndex - 3) * CHIP_SLOT), animated: !reduceMotion });
  }, [turnIndex, reduceMotion]);

  // Sala voltou pra espera (jogar de novo), fechou, ou o app perdeu a sala
  useEffect(() => {
    if (!code) {
      router.dismissTo("/");
      return;
    }
    if (room?.status === "lobby") router.replace("/sala/lobby");
    if (room?.status === "closed" && !isHost) {
      leaveRoom();
      Alert.alert(t("sala.fechada"));
      router.dismissTo("/");
    }
  }, [room?.status, code]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = async () => {
    await leaveRoom();
    router.dismissTo("/");
  };

  if (!room || !game || !card || !turnPlayer) {
    return (
      <ScreenView background={room?.deck?.color ?? colors.amarelo}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.preto }}>{t("jogo.embaralhando")}</Text>
        </View>
      </ScreenView>
    );
  }

  if (room.status === "over") {
    return (
      <GameOver
        players={players.map(({ id, name, color }) => ({ id, name, color }))}
        stats={game.stats}
        titles={game.titles}
        withDrinks={game.withDrinks}
        deckName={room.deck?.name ?? ""}
        onPlayAgain={isHost ? () => backToLobby() : leave}
        onBack={isHost ? () => backToLobby() : leave}
      />
    );
  }

  const background = isVote ? colors.roxo : (card.deckColor ?? room.deck?.color ?? colors.amarelo);
  const ink = inkOn(background);
  const dim = ink === colors.branco ? "rgba(255,255,255,0.25)" : "rgba(17,17,17,0.15)";
  const doses = game.withDrinks ? card.doses : null;
  const accent = background === colors.preto ? colors.roxo : background;
  const progress = (index + 1) / game.cards.length;

  const onDecided = (completed: boolean) => {
    setSentIndex(index);
    decide(completed).catch(() => setSentIndex(null));
  };

  const onVote = (chosenId: string) => {
    playFeedback();
    setSentIndex(index);
    vote(chosenId).catch(() => setSentIndex(null));
  };

  return (
    <ScreenView background={background} statusBar={ink === colors.branco ? "light" : "dark"}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Pressable onPress={isHost ? () => endGame() : leave} hitSlop={12} accessibilityRole="button" testID="sala-encerrar">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: ink }}>{isHost ? t("jogo.encerrar") : t("sala.sair")}</Text>
          </Pressable>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: ink }}>{t("jogo.progresso", { n: index + 1, total: game.cards.length })}</Text>
        </View>
        <View style={{ height: 4, borderRadius: 4, backgroundColor: dim, marginTop: 10 }}>
          <View style={{ height: 4, borderRadius: 4, width: `${progress * 100}%`, backgroundColor: ink }} />
        </View>
      </View>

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
            <View key={p.id} style={{ width: CHIP_SLOT, alignItems: "center", opacity: !p.online ? 0.3 : active || isVote ? 1 : 0.5 }}>
              <Chip color={p.color} label={p.name[0].toUpperCase()} size={active ? 40 : 30} active={active} />
              <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: ink, marginTop: 4 }}>{game.stats[p.id]?.score ?? 0}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12 }}>
        {isVote ? (
          waiting || game.votes[me ?? ""] ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: ink, textAlign: "center" }} accessibilityLiveRegion="polite">
                {t("sala.votou", { n: votesIn, total: voters })}
              </Text>
            </View>
          ) : (
            <VoteCard key={`${index}-${card.id}`} card={card} players={players} withDrinks={game.withDrinks} onChosen={onVote} />
          )
        ) : (
          <>
            <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: ink, marginBottom: 10 }} accessibilityLiveRegion="polite" numberOfLines={1}>
              {turnPlayer.id === me ? t("sala.suaVez") : t("jogo.vezDe", { nome: turnPlayer.name })}
            </Text>
            {myTurn && turnPlayer.id !== me ? (
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: ink, marginTop: -6, marginBottom: 8 }}>{t("sala.porAusente", { nome: turnPlayer.name })}</Text>
            ) : null}

            <View style={{ flex: 1, marginBottom: 16 }}>
              {index < game.cards.length - 1 ? (
                <View style={{ position: "absolute", top: 12, bottom: -12, left: 12, right: 12, opacity: 0.5 }}>
                  <CardBack color={colors.preto} />
                </View>
              ) : null}
              {myTurn && !waiting ? (
                <SwipeCard
                  key={`${index}-${card.id}`}
                  ref={cardRef}
                  card={card}
                  doses={doses}
                  accent={accent}
                  reduceMotion={!!reduceMotion}
                  onFlingStart={() => {
                    setFlyingIndex(index);
                    playFeedback();
                  }}
                  onDecided={onDecided}
                />
              ) : waiting ? null : (
                <CardFace title={card.title} text={card.text} points={card.points} doses={doses} accent={accent} credit={card.credit} />
              )}
            </View>

            {myTurn ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Button
                  style={{ flex: 1 }}
                  variant="branco"
                  label={t("jogo.passou")}
                  detail={doses ? plural(t, doses, "jogo.dose", "jogo.doses") : undefined}
                  onPress={() => cardRef.current?.fling(false)}
                  disabled={flying || waiting}
                  testID="passou"
                />
                <Button
                  style={{ flex: 1 }}
                  variant="preto"
                  label={t("jogo.cumpriu")}
                  detail={`+${card.points}`}
                  onPress={() => cardRef.current?.fling(true)}
                  disabled={flying || waiting}
                  testID="cumpriu"
                />
              </View>
            ) : (
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: ink, textAlign: "center", paddingVertical: 14 }}>
                {t("sala.aguarde", { nome: turnPlayer.name })}
              </Text>
            )}
          </>
        )}
      </View>
    </ScreenView>
  );
}
