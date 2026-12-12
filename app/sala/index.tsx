import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "../../components/Button";
import { Header } from "../../components/Header";
import { ScreenView } from "../../components/ScreenView";
import { useGame } from "../../context/GameContext";
import { useT } from "../../context/LanguageContext";
import { normalizeCode, useRoom } from "../../context/RoomContext";
import { colors, fonts } from "../../theme";

const inputStyle = {
  height: 54,
  backgroundColor: colors.branco,
  borderRadius: 16,
  paddingHorizontal: 18,
  fontFamily: fonts.bodyBold,
  fontSize: 18,
  color: colors.preto,
} as const;

/** Entrar numa sala: pelo link do QR Code (vem com o código) ou digitando o código */
export default function JoinRoom() {
  const params = useLocalSearchParams<{ c?: string }>();
  const router = useRouter();
  const t = useT();
  const { joinRoom, available } = useRoom();
  const { isAdultConfirmed, hydrated } = useGame();
  const [code, setCode] = useState(normalizeCode(params.c ?? ""));
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(available ? null : t("sala.erros.sem_firebase"));

  const join = async () => {
    if (busy || code.length !== 6 || !name.trim()) return;
    setBusy(true);
    setError(null);
    const res = await joinRoom(code, name);
    setBusy(false);
    if (res.ok) router.replace("/sala/lobby");
    else setError(t(`sala.erros.${res.error}`));
  };

  // Quem chegou pelo link e nunca abriu o app passa antes pela confirmação de idade
  if (hydrated && !isAdultConfirmed) return <Redirect href={{ pathname: "/boas-vindas", params: { sala: code } }} />;

  return (
    <ScreenView background={colors.amarelo}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }}>
          <Header title={t("sala.entrarTitulo")} subtitle={t("sala.entrarTexto")} />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.preto, marginBottom: 6 }}>{t("sala.codigo")}</Text>
          <TextInput
            value={code}
            onChangeText={(v) => setCode(normalizeCode(v))}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            placeholder="ABC123"
            placeholderTextColor={colors.tintaSuave}
            accessibilityLabel={t("sala.codigo")}
            style={{ ...inputStyle, fontFamily: fonts.display, fontSize: 26, letterSpacing: 6 }}
            testID="sala-input-codigo"
          />
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.preto, marginTop: 16, marginBottom: 6 }}>{t("sala.seuNome")}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={16}
            onSubmitEditing={join}
            returnKeyType="done"
            placeholder={t("jogadores.placeholder")}
            placeholderTextColor={colors.tintaSuave}
            accessibilityLabel={t("sala.seuNome")}
            style={inputStyle}
            testID="sala-input-nome"
          />
          {error ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.vermelho, marginTop: 12 }} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <View style={{ flex: 1, minHeight: 24 }} />
          <Button
            label={busy ? t("sala.entrando") : t("sala.entrar")}
            size="lg"
            disabled={!available || busy || code.length !== 6 || !name.trim()}
            onPress={join}
            testID="sala-entrar"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenView>
  );
}
