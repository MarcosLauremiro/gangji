import { useLocalSearchParams, useRouter } from "expo-router";
import { ComponentRef, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { Header } from "../../../components/Header";
import { ScreenView } from "../../../components/ScreenView";
import { Player, useGame } from "../../../context/GameContext";
import { useContent } from "../../../context/ContentContext";
import { audienceLabel, playersFit } from "../../../lib/types";
import { CHIP_COLORS, colors, fonts } from "../../../theme";

const MAX_PLAYERS = 10;
const MIN_PLAYERS = 2;

export default function Players() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getDeckMeta } = useContent();
  const deck = getDeckMeta(id);
  const { players, setPlayers } = useGame();

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const addPlayer = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (players.length >= MAX_PLAYERS) {
      setError(`O limite é de ${MAX_PLAYERS} jogadores.`);
      return;
    }
    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`Já tem alguém chamado ${trimmed}. Use um apelido diferente.`);
      return;
    }
    const used = players.map((p) => p.color);
    const color = CHIP_COLORS.find((c) => !used.includes(c)) ?? CHIP_COLORS[0];
    const player: Player = { id: `${Date.now()}`, name: trimmed, color };
    setPlayers([...players, player]);
    setName("");
    setError(null);
    inputRef.current?.focus();
  };

  const removePlayer = (playerId: string) => {
    setPlayers(players.filter((p) => p.id !== playerId));
    setError(null);
  };

  const missing = MIN_PLAYERS - players.length;

  // Aviso quando o número de pessoas não combina com o baralho
  const fit = playersFit(deck?.audience);
  const fitHint =
    fit === "casal" && players.length > 2
      ? "Esse baralho foi pensado pra casal. Com mais gente, algumas cartas podem não fazer sentido."
      : fit === "galera" && players.length === 2
        ? "Dá pra jogar a dois, mas esse baralho fica melhor com 3 ou mais pessoas."
        : null;
  const who = audienceLabel(deck?.audience);

  return (
    <ScreenView background={colors.mesa}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          data={players}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}
          ListHeaderComponent={
            <View>
              <Header title="Quem vai jogar?" subtitle={deck ? `Baralho ${deck.name}${who ? ` · ${who}` : ""}` : undefined} backLabel="Baralhos" />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: colors.louca,
                  borderRadius: 16,
                  paddingLeft: 18,
                  padding: 6,
                  marginBottom: 8,
                }}
              >
                <TextInput
                  ref={inputRef}
                  value={name}
                  onChangeText={(t) => {
                    setName(t);
                    if (error) setError(null);
                  }}
                  onSubmitEditing={addPlayer}
                  placeholder="Nome ou apelido"
                  placeholderTextColor={colors.tintaSuave}
                  returnKeyType="done"
                  submitBehavior="submit"
                  maxLength={16}
                  accessibilityLabel="Nome do jogador"
                  style={{ flex: 1, height: 48, fontFamily: fonts.bodyBold, fontSize: 18, color: colors.tinta }}
                />
                <Pressable
                  onPress={addPlayer}
                  accessibilityRole="button"
                  accessibilityLabel="Adicionar jogador"
                  style={({ pressed }) => ({
                    height: 48,
                    paddingHorizontal: 18,
                    borderRadius: 12,
                    backgroundColor: colors.tinta,
                    justifyContent: "center",
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.louca }}>Adicionar</Text>
                </Pressable>
              </View>
              <Text
                style={{
                  fontFamily: fonts.bodyBold,
                  fontSize: 14,
                  color: error ? colors.lata : colors.tintaSuave,
                  marginBottom: 12,
                  minHeight: 20,
                }}
              >
                {error ?? `${players.length} de ${MAX_PLAYERS} jogadores`}
              </Text>
              {fitHint ? (
                <View style={{ backgroundColor: colors.branco, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.preto }}>{fitHint}</Text>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tinta, marginTop: 8 }}>
              Adicione pelo menos duas pessoas. A ordem da lista é a ordem das jogadas.
            </Text>
          }
          renderItem={({ item }) => (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingVertical: 10,
              }}
            >
              <Chip color={item.color} label={item.name[0].toUpperCase()} size={46} />
              <Text style={{ flex: 1, fontFamily: fonts.bodyBlack, fontSize: 20, color: colors.tinta }}>{item.name}</Text>
              <Pressable onPress={() => removePlayer(item.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remover ${item.name}`}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tintaSuave, textDecorationLine: "underline" }}>
                  Remover
                </Text>
              </Pressable>
            </View>
          )}
        />

        <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 }}>
          <Button
            label={missing > 0 ? `Falta${missing > 1 ? "m" : ""} ${missing} jogador${missing > 1 ? "es" : ""}` : "Continuar"}
            size="lg"
            disabled={missing > 0}
            onPress={() => router.push({ pathname: "/baralhos/[id]", params: { id } })}
            testID="continuar"
          />
        </View>
      </KeyboardAvoidingView>
    </ScreenView>
  );
}
