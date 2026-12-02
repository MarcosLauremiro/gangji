import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { Header } from "../../../components/Header";
import { ScreenView } from "../../../components/ScreenView";
import { CardSlider } from "../../../components/CardSlider";
import { useGame } from "../../../context/GameContext";
import { useContent, useDeckCards } from "../../../context/ContentContext";
import { isVoteCard, MIX_DECK_ID, VOTE_DECK_ID } from "../../../lib/types";
import { colors, fonts } from "../../../theme";

function SectionTitle({ children }: { children: string }) {
  return <Text style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 27, color: colors.tinta, marginBottom: 8 }}>{children}</Text>;
}

export default function GameSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { players, settings, setSettings } = useGame();
  const { getDeckMeta, mixSelection } = useContent();
  const deck = getDeckMeta(id);
  const deckCards = useDeckCards(id);
  // A votação já está no monte: o próprio baralho é de votação, ou a mistura inclui um
  const hasVotes =
    id === VOTE_DECK_ID ||
    (id === MIX_DECK_ID && mixSelection.includes(VOTE_DECK_ID)) ||
    (deckCards.cards.length > 0 && deckCards.cards.every(isVoteCard));

  // Mínimo: duas cartas por jogador. Máximo: o baralho todo.
  const total = deckCards.cards.length;
  const minCards = Math.min(total, Math.max(1, players.length * 2));
  const maxCards = total;
  const cards = Math.min(maxCards, Math.max(minCards, settings.rounds));

  // Mantém a configuração dentro do intervalo quando muda o baralho ou o número de jogadores
  useEffect(() => {
    if (deckCards.status === "ready" && total > 0 && cards !== settings.rounds) setSettings({ ...settings, rounds: cards });
  }, [deckCards.status, total, cards, settings, setSettings]);

  if (!deck) return <Redirect href="/" />;

  const perPlayer = players.length ? Math.floor(cards / players.length) : 0;

  return (
    <ScreenView background={colors.mesa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }}>
        <Header title="Como vai ser a partida?" subtitle={`Baralho ${deck.name}`} backLabel="Jogadores" />

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <SectionTitle>Quantas cartas</SectionTitle>
            <Text style={{ fontFamily: fonts.display, fontSize: 30, color: colors.tinta }}>
              {deckCards.status === "ready" ? cards : "–"}
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15 }}> cartas</Text>
            </Text>
          </View>
          {deckCards.status === "loading" ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.tinta }}>Embaralhando as cartas…</Text>
          ) : deckCards.status === "error" ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.lata }}>
              {deckCards.error?.offline
                ? "Sem conexão, e as cartas desse baralho ainda não estão no celular. Conecte-se uma vez pra baixar."
                : (deckCards.error?.message ?? "Não deu pra abrir esse baralho.")}
            </Text>
          ) : total === 0 ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.lata }}>
              Esse baralho ainda não tem cartas. Volte e escreva algumas.
            </Text>
          ) : (
            <>
              {minCards < maxCards ? (
                <CardSlider
                  min={minCards}
                  max={maxCards}
                  value={cards}
                  onChange={(v) => setSettings({ ...settings, rounds: v })}
                  accent={deck.color}
                />
              ) : null}
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 6 }}>
                {perPlayer === 1 ? "1 carta pra cada jogador." : `${perPlayer} cartas pra cada jogador.`}
              </Text>
            </>
          )}
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>Com bebida</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                {settings.withDrinks
                  ? "Quem não cumprir o desafio bebe as doses da carta."
                  : "Quem não cumprir só passa a vez, sem pontos."}
              </Text>
            </View>
            <Switch
              value={settings.withDrinks}
              onValueChange={(v) => setSettings({ ...settings, withDrinks: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel="Jogar com bebida"
            />
          </View>
        </View>

        {!hasVotes ? (
          <View style={{ marginBottom: 28 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <View style={{ flex: 1 }}>
                <SectionTitle>Misturar votações</SectionTitle>
                <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                  Entram cartas de “Quem é mais provável” no meio do baralho, mais ou menos 1 a cada 5.
                </Text>
              </View>
              <Switch
                value={settings.mixVotes}
                onValueChange={(v) => setSettings({ ...settings, mixVotes: v })}
                trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
                thumbColor={colors.branco}
                accessibilityLabel="Misturar votações"
                testID="misturar-votacoes"
              />
            </View>
          </View>
        ) : null}

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>Som das cartas</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                Barulhinho de carta ao passar a vez. Respeita o modo silencioso.
              </Text>
            </View>
            <Switch
              value={settings.sound}
              onValueChange={(v) => setSettings({ ...settings, sound: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel="Som das cartas"
            />
          </View>
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <View style={{ flex: 1 }}>
              <SectionTitle>Música de fundo</SectionTitle>
              <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: -4 }}>
                Bem baixinha, pra dar clima. Desligue se já tiver som rolando.
              </Text>
            </View>
            <Switch
              value={settings.music}
              onValueChange={(v) => setSettings({ ...settings, music: v })}
              trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
              thumbColor={colors.branco}
              accessibilityLabel="Música de fundo"
            />
          </View>
        </View>

        <View style={{ marginBottom: 28 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <SectionTitle>{`${players.length} jogadores`}</SectionTitle>
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tinta, textDecorationLine: "underline" }}>
                Editar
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
          label="Embaralhar e começar"
          size="lg"
          onPress={() => router.push({ pathname: "/baralhos/[id]/jogo", params: { id } })}
          disabled={players.length < 2 || deckCards.status !== "ready" || total === 0}
          testID="comecar"
        />
      </ScrollView>
    </ScreenView>
  );
}
