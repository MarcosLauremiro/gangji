import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { Header } from "../../../components/Header";
import { ScreenView } from "../../../components/ScreenView";
import { CardSlider } from "../../../components/CardSlider";
import { useGame } from "../../../context/GameContext";
import { useContent, useDeckCards } from "../../../context/ContentContext";
import { useT } from "../../../context/LanguageContext";
import { useRoom } from "../../../context/RoomContext";
import { deal } from "../../../lib/game";
import { plural } from "../../../lib/i18n";
import { isVoteCard, MIX_DECK_ID, VOTE_DECK_ID } from "../../../lib/types";
import { colors, fonts } from "../../../theme";

function SectionTitle({ children }: { children: string }) {
  return <Text style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 27, color: colors.tinta, marginBottom: 8 }}>{children}</Text>;
}

export default function GameSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const game = useGame();
  const { settings, setSettings } = game;
  const room = useRoom();
  /** Partida em vários celulares: quem criou a sala escolhe as cartas aqui */
  const online = !!room.code && room.isHost && room.room?.status === "lobby";
  const players = online ? room.players.filter((p) => p.online) : game.players;
  const [starting, setStarting] = useState(false);
  const { getDeckMeta, mixSelection } = useContent();
  const t = useT();
  const deck = getDeckMeta(id);
  const deckCards = useDeckCards(id);
  // A votação já está no monte: o próprio baralho é de votação, ou a mistura inclui um
  const hasVotes =
    id === VOTE_DECK_ID ||
    (id === MIX_DECK_ID && mixSelection.includes(VOTE_DECK_ID)) ||
    (deckCards.cards.length > 0 && deckCards.cards.every(isVoteCard));
  const mixVotes = settings.mixVotes && !hasVotes;
  const voteCards = useDeckCards(online && mixVotes ? VOTE_DECK_ID : undefined);

  // Todo mundo recebe a mesma quantidade de cartas. As de votação não contam (não gastam a vez),
  // a não ser num baralho só de votação.
  const total = deckCards.cards.length;
  const challenges = deckCards.cards.filter((c) => !isVoteCard(c)).length || total;
  const n = Math.max(1, players.length);
  const maxCards = Math.floor(challenges / n);
  const minCards = Math.min(maxCards, 2);
  const cards = Math.min(maxCards, Math.max(minCards, settings.perPlayer));

  // Mantém a configuração dentro do intervalo quando muda o baralho ou o número de jogadores
  useEffect(() => {
    if (deckCards.status === "ready" && maxCards > 0 && cards !== settings.perPlayer) setSettings({ ...settings, perPlayer: cards });
  }, [deckCards.status, maxCards, cards, settings, setSettings]);

  if (!deck) return <Redirect href="/" />;

  const totalCards = cards * players.length;

  return (
    <ScreenView background={colors.mesa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }}>
        <Header title={t("partida.titulo")} subtitle={t("jogadores.baralho", { nome: deck.name })} backLabel={t("partida.jogadores")} />

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <SectionTitle>{t("partida.quantas")}</SectionTitle>
            <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.tinta }}>
              {deckCards.status === "ready" ? cards : "–"}
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15 }}> {t("partida.cartasUnidade")}</Text>
            </Text>
          </View>
          {deckCards.status === "loading" ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.tinta }}>{t("partida.embaralhando")}</Text>
          ) : deckCards.status === "error" ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.lata }}>
              {deckCards.error?.offline
                ? t("partida.semConexao")
                : (deckCards.error?.message ?? t("partida.erroAbrir"))}
            </Text>
          ) : maxCards === 0 ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.lata }}>
              {total === 0 ? t("partida.vazio") : t("partida.poucas")}
            </Text>
          ) : (
            <>
              {minCards < maxCards ? (
                <CardSlider
                  min={minCards}
                  max={maxCards}
                  value={cards}
                  onChange={(v) => setSettings({ ...settings, perPlayer: v })}
                  accent={deck.color}
                />
              ) : null}
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 6 }}>
                {plural(t, totalCards, "partida.total1", "partida.total")}
              </Text>
            </>
          )}
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>{t("partida.comBebida")}</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                {settings.withDrinks
                  ? t("partida.comBebidaSim")
                  : t("partida.comBebidaNao")}
              </Text>
            </View>
            <Switch
              value={settings.withDrinks}
              onValueChange={(v) => setSettings({ ...settings, withDrinks: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel={t("partida.comBebidaA11y")}
            />
          </View>
        </View>

        {!hasVotes ? (
          <View style={{ marginBottom: 28 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <View style={{ flex: 1 }}>
                <SectionTitle>{t("partida.misturarVotacoes")}</SectionTitle>
                <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                  {t("partida.misturarVotacoesTexto")}
                </Text>
              </View>
              <Switch
                value={settings.mixVotes}
                onValueChange={(v) => setSettings({ ...settings, mixVotes: v })}
                trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
                thumbColor={colors.branco}
                accessibilityLabel={t("partida.misturarVotacoes")}
                testID="misturar-votacoes"
              />
            </View>
          </View>
        ) : null}

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>{t("ajustes.som")}</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                {t("ajustes.somTexto")}
              </Text>
            </View>
            <Switch
              value={settings.sound}
              onValueChange={(v) => setSettings({ ...settings, sound: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel={t("ajustes.som")}
            />
          </View>
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>{t("ajustes.musica")}</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                {t("partida.musicaTexto")}
              </Text>
            </View>
            <Switch
              value={settings.music}
              onValueChange={(v) => setSettings({ ...settings, music: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel={t("ajustes.musica")}
            />
          </View>
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <SectionTitle>{plural(t, players.length, "partida.nJogador", "partida.nJogadores")}</SectionTitle>
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tinta, textDecorationLine: "underline" }}>
                {t("partida.editar")}
              </Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {players.map((p) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 8 }}>
                <Chip color={p.color} label={p.name[0].toUpperCase()} size={32} />
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tinta }}>{p.name}</Text>
              </View>
            ))}
          </View>
        </View>

        {deck.notice ? (
          <View style={{ backgroundColor: colors.louca, borderRadius: 16, padding: 16, marginBottom: 28 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.tinta }}>{deck.notice}</Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        <Button
          label={t("partida.comecar")}
          size="lg"
          onPress={async () => {
            if (!online) {
              router.push({ pathname: "/baralhos/[id]/jogo", params: { id } });
              return;
            }
            setStarting(true);
            const cards = deal(deckCards.cards, mixVotes ? voteCards.cards : [], players.length, settings.perPlayer);
            try {
              await room.startGame(cards, settings.withDrinks);
              router.replace("/sala/jogo");
            } finally {
              setStarting(false);
            }
          }}
          disabled={players.length < 2 || deckCards.status !== "ready" || maxCards === 0 || starting || (online && mixVotes && voteCards.status === "loading")}
          testID="comecar"
        />
      </ScrollView>
    </ScreenView>
  );
}
