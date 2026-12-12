import { useLocalSearchParams, useRouter } from "expo-router";
import { ComponentRef, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Button } from "../../../components/Button";
import { Chip } from "../../../components/Chip";
import { Header } from "../../../components/Header";
import { ScreenView } from "../../../components/ScreenView";
import { Player, useGame } from "../../../context/GameContext";
import { useContent } from "../../../context/ContentContext";
import { useT } from "../../../context/LanguageContext";
import { plural } from "../../../lib/i18n";
import { audienceLabel, playersFit } from "../../../lib/types";
import { CHIP_COLORS, colors, fonts } from "../../../theme";
import { FIT_ONE } from "../../../lib/text";
import { useRoom } from "../../../context/RoomContext";

/** Escolha entre jogar passando um celular ou cada um no seu */
function ModeSwitch({ online, onChange }: { online: boolean; onChange: (online: boolean) => void }) {
  const t = useT();
  const option = (value: boolean, label: string) => (
    <Pressable
      onPress={() => onChange(value)}
      accessibilityRole="radio"
      accessibilityState={{ selected: online === value }}
      testID={value ? "modo-varios" : "modo-um"}
      style={{
        flex: 1,
        height: 44,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 10,
        backgroundColor: online === value ? colors.preto : "transparent",
      }}
    >
      <Text {...FIT_ONE} style={{ fontFamily: fonts.bodyBlack, fontSize: 15, color: online === value ? colors.branco : colors.preto }}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", backgroundColor: "rgba(17,17,17,0.08)", borderRadius: 999, padding: 4, marginBottom: 12 }}>
      {option(false, t("sala.modoUm"))}
      {option(true, t("sala.modoVarios"))}
    </View>
  );
}

const MAX_PLAYERS = 10;
const MIN_PLAYERS = 2;

export default function Players() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getDeckMeta } = useContent();
  const deck = getDeckMeta(id);
  const { players, setPlayers } = useGame();
  const t = useT();
  const room = useRoom();
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const addPlayer = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (players.length >= MAX_PLAYERS) {
      setError(t("jogadores.limite", { n: MAX_PLAYERS }));
      return;
    }
    if (players.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(t("jogadores.repetido", { nome: trimmed }));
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

  /** Vários celulares: cria a sala com o nome de quem está segurando este celular */
  const createRoom = async () => {
    const trimmed = name.trim();
    if (!trimmed || !deck || busy) return;
    setBusy(true);
    setError(null);
    const res = await room.createRoom(trimmed);
    if (res.ok) {
      await room.setDeck({ id: deck.id, name: deck.name, color: deck.color }).catch(() => {});
      setName("");
      router.push("/sala/lobby");
    } else {
      setError(t(`sala.erros.${res.error}`));
    }
    setBusy(false);
  };

  // Aviso quando o número de pessoas não combina com o baralho
  const fit = playersFit(deck?.audience);
  const fitHint =
    fit === "casal" && players.length > 2
      ? t("jogadores.avisoCasal")
      : fit === "galera" && players.length === 2
        ? t("jogadores.avisoGalera")
        : null;
  const who = audienceLabel(deck?.audience);

  return (
    <ScreenView background={colors.mesa}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <FlatList
          data={online ? [] : players}
          keyExtractor={(p) => p.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24 }}
          ListHeaderComponent={
            <View>
              <Header title={t("jogadores.titulo")} subtitle={deck ? `${t("jogadores.baralho", { nome: deck.name })}${who ? ` · ${who}` : ""}` : undefined} backLabel={t("comum.baralhosVoltar")} />
              {room.available ? <ModeSwitch online={online} onChange={(v) => { setOnline(v); setError(null); }} /> : null}
              {online ? (
                <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginBottom: 12 }}>{t("sala.modoTexto")}</Text>
              ) : null}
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
                  onChangeText={(v) => {
                    setName(v);
                    if (error) setError(null);
                  }}
                  onSubmitEditing={online ? createRoom : addPlayer}
                  placeholder={online ? t("sala.seuNome") : t("jogadores.placeholder")}
                  placeholderTextColor={colors.tintaSuave}
                  returnKeyType="done"
                  submitBehavior="submit"
                  maxLength={16}
                  accessibilityLabel={t("jogadores.nomeA11y")}
                  style={{ flex: 1, height: 48, fontFamily: fonts.bodyBold, fontSize: 18, color: colors.tinta }}
                />
                {online ? null : (
                <Pressable
                  onPress={addPlayer}
                  accessibilityRole="button"
                  accessibilityLabel={t("jogadores.adicionarA11y")}
                  style={({ pressed }) => ({
                    height: 48,
                    paddingHorizontal: 18,
                    borderRadius: 12,
                    backgroundColor: colors.tinta,
                    justifyContent: "center",
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <Text {...FIT_ONE} style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: colors.louca }}>{t("jogadores.adicionar")}</Text>
                </Pressable>
                )}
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
                {error ?? (online ? "" : t("jogadores.contagem", { n: players.length, max: MAX_PLAYERS }))}
              </Text>
              {fitHint ? (
                <View style={{ backgroundColor: colors.branco, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.preto }}>{fitHint}</Text>
                </View>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            online ? undefined : <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tinta, marginTop: 8 }}>
              {t("jogadores.vazio")}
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
              <Pressable onPress={() => removePlayer(item.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("jogadores.removerA11y", { nome: item.name })}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.tintaSuave, textDecorationLine: "underline" }}>
                  {t("jogadores.remover")}
                </Text>
              </Pressable>
            </View>
          )}
        />

        <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 }}>
          {online ? (
            <Button
              label={busy ? t("sala.criando") : t("sala.criar")}
              size="lg"
              disabled={!name.trim() || busy}
              onPress={createRoom}
              testID="criar-sala"
            />
          ) : (
          <Button
            label={missing > 0 ? plural(t, missing, "jogadores.falta1", "jogadores.faltam") : t("boasVindas.continuar")}
            size="lg"
            disabled={missing > 0}
            onPress={() => router.push({ pathname: "/baralhos/[id]", params: { id } })}
            testID="continuar"
          />
          )}
        </View>
      </KeyboardAvoidingView>
    </ScreenView>
  );
}
