import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "../../components/Button";
import { ColorPicker, DECK_COLORS } from "../../components/ColorPicker";
import { Header } from "../../components/Header";
import { CardBack } from "../../components/PlayingCard";
import { PurchaseSheet } from "../../components/PurchaseSheet";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { useT } from "../../context/LanguageContext";
import { plural } from "../../lib/i18n";
import { CUSTOM_SLOT_STORE_ID, EXTRA_DECK_PRICE_CENTS } from "../../lib/types";
import { colors, fonts } from "../../theme";

export default function NewCustomDeck() {
  const router = useRouter();
  const { createDeck, quota } = useContent();
  const t = useT();
  const [name, setName] = useState("");
  const [color, setColor] = useState(DECK_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPurchase, setNeedsPurchase] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setError(t("novo.semNome"));
      return;
    }
    setSaving(true);
    setError(null);
    const result = await createDeck(name.trim(), color);
    setSaving(false);
    if (result.ok) {
      router.replace({ pathname: "/meus-baralhos/[id]", params: { id: result.value.id } });
    } else if (result.code === "precisa_comprar_baralho") {
      setNeedsPurchase(true);
    } else {
      setError(result.message);
    }
  };

  return (
    <ScreenView background={colors.mesa}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <Header title={t("novo.titulo")} subtitle={t("novo.subtitulo")} backLabel={t("comum.baralhosVoltar")} />

          <View style={{ alignItems: "center", marginVertical: 10 }}>
            <View style={{ width: 120, height: 166, transform: [{ rotate: "-4deg" }] }}>
              <CardBack color={color} small />
            </View>
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.tinta, marginTop: 14, textAlign: "center" }} numberOfLines={1}>
              {name.trim() || t("novo.nome")}
            </Text>
          </View>

          <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta, marginTop: 14, marginBottom: 10 }}>{t("novo.nomeLabel")}</Text>
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error) setError(null);
            }}
            placeholder={t("novo.exemplo")}
            placeholderTextColor={colors.tintaSuave}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel={t("novo.nome")}
            style={{
              backgroundColor: colors.louca,
              borderRadius: 16,
              height: 56,
              paddingHorizontal: 18,
              fontFamily: fonts.bodyBold,
              fontSize: 18,
              color: colors.tinta,
            }}
          />

          <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta, marginTop: 24, marginBottom: 12 }}>{t("novo.cor")}</Text>
          <ColorPicker value={color} onChange={setColor} />

          {error ? <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.lata, marginTop: 18 }}>{error}</Text> : null}

          <View style={{ flex: 1, minHeight: 24 }} />
          <Button label={saving ? t("novo.criando") : t("novo.criar")} size="lg" onPress={submit} disabled={saving} testID="criar-baralho" />
        </ScrollView>
      </KeyboardAvoidingView>

      <PurchaseSheet
        visible={needsPurchase}
        onClose={() => setNeedsPurchase(false)}
        title={t("grupo.extra")}
        description={t("novo.extraTexto", { baralhos: plural(t, quota.used, "comum.baralho", "comum.baralhos"), n: quota.maxCardsPerDeck })}
        color={color}
        priceCents={EXTRA_DECK_PRICE_CENTS}
        storeProductId={CUSTOM_SLOT_STORE_ID}
      />
    </ScreenView>
  );
}
