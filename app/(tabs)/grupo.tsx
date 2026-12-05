import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { DeckTile } from "../../components/DeckTile";
import { TAB_BAR_SPACE } from "../../components/FloatingTabBar";
import { Mascot } from "../../components/Mascot";
import { PurchaseSheet } from "../../components/PurchaseSheet";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { useT } from "../../context/LanguageContext";
import { CUSTOM_SLOT_STORE_ID, EXTRA_DECK_PRICE_CENTS, formatPrice } from "../../lib/types";
import { colors, fonts } from "../../theme";

/** Aba Do grupo: baralhos escritos pela turma. */
export default function GroupTab() {
  const router = useRouter();
  const { customDecks, quota } = useContent();
  const [buying, setBuying] = useState(false);
  const t = useT();
  const canCreate = quota.used < quota.allowed;

  return (
    <ScreenView background={colors.amarelo}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: TAB_BAR_SPACE + 10 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 44, color: colors.preto }} accessibilityRole="header">
              {t("grupo.titulo")}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.preto, marginTop: 2 }}>
              {t("grupo.texto", { n: quota.maxCardsPerDeck })}
            </Text>
          </View>
          <Mascot color={colors.roxo} face="topa" arms="aceno" size={46} rotate={8} />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 18 }}>
          {customDecks.map((d) => (
            <DeckTile
              key={d.id}
              title={d.name}
              detail={t("grupo.contagem", { n: d.cards.length, max: quota.maxCardsPerDeck })}
              color={d.color}
              onPress={() => router.push({ pathname: "/meus-baralhos/[id]", params: { id: d.id } })}
            />
          ))}
          <DeckTile
            dashed
            title={customDecks.length ? t("grupo.criarOutro") : t("grupo.criar")}
            detail={canCreate ? t("grupo.primeiroGratis") : t("grupo.extra")}
            tag={canCreate ? undefined : formatPrice(EXTRA_DECK_PRICE_CENTS)}
            color={colors.preto}
            testID="criar-baralho-grupo"
            onPress={() => (canCreate ? router.push("/meus-baralhos/novo") : setBuying(true))}
          />
        </View>
      </ScrollView>

      <PurchaseSheet
        visible={buying}
        onClose={() => setBuying(false)}
        title={t("grupo.extra")}
        description={t("grupo.extraTexto", { n: quota.maxCardsPerDeck })}
        color={colors.preto}
        priceCents={EXTRA_DECK_PRICE_CENTS}
        storeProductId={CUSTOM_SLOT_STORE_ID}
      />
    </ScreenView>
  );
}
