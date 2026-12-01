import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { DeckTile } from "../../components/DeckTile";
import { TAB_BAR_SPACE } from "../../components/FloatingTabBar";
import { Mascot } from "../../components/Mascot";
import { PurchaseSheet } from "../../components/PurchaseSheet";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { hasApi } from "../../lib/api";
import { DeckInfo, formatPrice } from "../../lib/types";
import { colors, fonts } from "../../theme";

function detailOf(d: DeckInfo) {
  if (d.isFree) return `${d.cardCount} cartas · grátis`;
  return `${d.cardCount} cartas`;
}

/** Aba Jogar: escolha do baralho. */
export default function PlayTab() {
  const router = useRouter();
  const { catalog, customDecks, online } = useContent();
  const [buying, setBuying] = useState<DeckInfo | null>(null);

  const published = catalog.filter((d) => d.status === "publicado");
  // Liberados primeiro, depois os pagos
  const available = [...published.filter((d) => d.unlocked), ...published.filter((d) => !d.unlocked)];
  const soon = catalog.filter((d) => d.status === "em-breve");

  return (
    <ScreenView background={colors.amarelo}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: TAB_BAR_SPACE + 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 53, color: colors.preto }} accessibilityRole="header">
            Vira!
          </Text>
          <Mascot color={colors.rosa} face="pisca" size={36} rotate={10} />
        </View>
        <Text style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.preto, marginTop: 2 }}>
          Escolha o baralho
        </Text>
        {hasApi && !online ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.pretoSuave, marginTop: 2 }}>
            Sem conexão: mostrando o que está salvo no celular.
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14 }}>
          {available.map((d) => (
            <DeckTile
              key={d.id}
              title={d.name}
              detail={detailOf(d)}
              color={d.color}
              tag={d.unlocked ? undefined : formatPrice(d.priceCents)}
              testID={`baralho-${d.id}`}
              onPress={() =>
                d.unlocked ? router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: d.id } }) : setBuying(d)
              }
            />
          ))}
          <DeckTile
            title="Do seu grupo"
            detail={customDecks.length ? `${customDecks.length} ${customDecks.length === 1 ? "baralho" : "baralhos"}` : "Até 25 cartas suas"}
            color={colors.preto}
            onPress={() => router.navigate("/grupo")}
          />
          {soon.length ? (
            <DeckTile
              title="Em breve"
              detail={soon
                .slice(0, 2)
                .map((d) => d.name)
                .join(", ")
                .concat(soon.length > 2 ? ` e +${soon.length - 2}` : "")}
              color={colors.preto}
              faded
            />
          ) : null}
        </View>
      </ScrollView>

      <PurchaseSheet
        visible={buying !== null}
        onClose={() => setBuying(null)}
        title={buying?.name ?? ""}
        description={buying?.description ?? ""}
        detail={buying ? `${buying.cardCount} cartas` : undefined}
        color={buying?.color ?? colors.vermelho}
        priceCents={buying?.priceCents ?? null}
      />
    </ScreenView>
  );
}
