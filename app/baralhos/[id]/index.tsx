import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { Header } from "../../../components/Header";
import { ScreenView } from "../../../components/ScreenView";
import { RoundCount, useGame } from "../../../context/GameContext";
import { decks } from "../../../data/decks";
import { colors, fonts } from "../../../theme";

function SectionTitle({ children }: { children: string }) {
  return <Text style={{ fontFamily: fonts.slab, fontSize: 20, color: colors.tinta, marginBottom: 10 }}>{children}</Text>;
}

export default function GameSetup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { players, settings, setSettings } = useGame();
  const deck = decks.find((d) => d.id === id);

  if (!deck) return <Redirect href="/baralhos" />;

  const total = deck.cards.length;
  const options: { value: RoundCount; label: string }[] = [
    ...(total > 10 ? [{ value: 10 as const, label: "10" }] : []),
    ...(total > 20 ? [{ value: 20 as const, label: "20" }] : []),
    { value: "all", label: `Todas (${total})` },
  ];
  const rounds = options.some((o) => o.value === settings.rounds) ? settings.rounds : "all";

  return (
    <ScreenView background={colors.mesa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }}>
        <Header title="Como vai ser a partida?" subtitle={`Baralho ${deck.name}`} backLabel="Jogadores" />

        <View style={{ marginBottom: 28 }}>
          <SectionTitle>Quantas cartas</SectionTitle>
          <View
            accessibilityRole="radiogroup"
            style={{ flexDirection: "row", backgroundColor: "rgba(26,20,16,0.1)", borderRadius: 16, padding: 4 }}
          >
            {options.map((o) => {
              const selected = o.value === rounds;
              return (
                <Pressable
                  key={String(o.value)}
                  onPress={() => setSettings({ ...settings, rounds: o.value })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={{
                    flex: 1,
                    height: 48,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected ? colors.tinta : "transparent",
                  }}
                >
                  <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: selected ? colors.louca : colors.tinta }}>
                    {o.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
              trackColor={{ false: "rgba(26,20,16,0.25)", true: colors.lata }}
              thumbColor={colors.louca}
              accessibilityLabel="Jogar com bebida"
            />
          </View>
        </View>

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
              trackColor={{ false: "rgba(26,20,16,0.25)", true: colors.lata }}
              thumbColor={colors.louca}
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
              trackColor={{ false: "rgba(26,20,16,0.25)", true: colors.lata }}
              thumbColor={colors.louca}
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
          disabled={players.length < 2}
          testID="comecar"
        />
      </ScrollView>
    </ScreenView>
  );
}
