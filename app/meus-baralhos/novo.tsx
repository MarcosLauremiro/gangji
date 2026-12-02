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
import { CUSTOM_SLOT_STORE_ID, EXTRA_DECK_PRICE_CENTS } from "../../lib/types";
import { colors, fonts } from "../../theme";

export default function NewCustomDeck() {
  const router = useRouter();
  const { createDeck, quota } = useContent();
  const [name, setName] = useState("");
  const [color, setColor] = useState(DECK_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPurchase, setNeedsPurchase] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      setError("Dê um nome pro baralho.");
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
          <Header title="Novo baralho do grupo" subtitle="Depois você escreve as cartas." backLabel="Baralhos" />

          <View style={{ alignItems: "center", marginVertical: 10 }}>
            <View style={{ width: 120, height: 166, transform: [{ rotate: "-4deg" }] }}>
              <CardBack color={color} small />
            </View>
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.tinta, marginTop: 14, textAlign: "center" }} numberOfLines={1}>
              {name.trim() || "Nome do baralho"}
            </Text>
          </View>

          <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta, marginTop: 14, marginBottom: 10 }}>Nome</Text>
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (error) setError(null);
            }}
            placeholder="Ex.: Turma do churrasco"
            placeholderTextColor={colors.tintaSuave}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Nome do baralho"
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

          <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta, marginTop: 24, marginBottom: 12 }}>Cor do verso</Text>
          <ColorPicker value={color} onChange={setColor} />

          {error ? <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.lata, marginTop: 18 }}>{error}</Text> : null}

          <View style={{ flex: 1, minHeight: 24 }} />
          <Button label={saving ? "Criando…" : "Criar baralho"} size="lg" onPress={submit} disabled={saving} testID="criar-baralho" />
        </ScrollView>
      </KeyboardAvoidingView>

      <PurchaseSheet
        visible={needsPurchase}
        onClose={() => setNeedsPurchase(false)}
        title="Baralho extra"
        description={`Você já tem ${quota.used} baralho${quota.used === 1 ? "" : "s"} do grupo. Cada baralho extra libera mais um, com até ${quota.maxCardsPerDeck} cartas.`}
        color={color}
        priceCents={EXTRA_DECK_PRICE_CENTS}
        storeProductId={CUSTOM_SLOT_STORE_ID}
      />
    </ScreenView>
  );
}
