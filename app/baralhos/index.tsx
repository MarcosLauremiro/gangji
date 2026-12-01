import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Header } from "../../components/Header";
import { CardBack } from "../../components/PlayingCard";
import { PurchaseSheet } from "../../components/PurchaseSheet";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { hasApi } from "../../lib/api";
import { DeckInfo, EXTRA_DECK_PRICE_CENTS, formatPrice } from "../../lib/types";
import { colors, fonts } from "../../theme";

/** Montinho de cartas: o verso do baralho com duas cartas tortas por baixo. */
function DeckStack({ color, dashed }: { color: string; dashed?: boolean }) {
  if (dashed) {
    return (
      <View
        style={{
          width: 76,
          height: 104,
          borderRadius: 14,
          borderWidth: 2,
          borderStyle: "dashed",
          borderColor: colors.tinta,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontFamily: fonts.slab, fontSize: 36, color: colors.tinta }}>+</Text>
      </View>
    );
  }
  return (
    <View style={{ width: 76, height: 104 }}>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ rotate: "-8deg" }] }}>
        <CardBack color={color} small style={{ opacity: 0.55 }} />
      </View>
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ rotate: "5deg" }] }}>
        <CardBack color={color} small style={{ opacity: 0.8 }} />
      </View>
      <CardBack color={color} small />
    </View>
  );
}

function Row({
  color,
  title,
  description,
  detail,
  detailColor,
  faded,
  dashed,
  onPress,
  label,
}: {
  color: string;
  title: string;
  description: string;
  detail: string;
  detailColor: string;
  faded?: boolean;
  dashed?: boolean;
  onPress?: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 20,
        paddingVertical: 18,
        opacity: faded ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <DeckStack color={color} dashed={dashed} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.slab, fontSize: 22, lineHeight: 27, color: colors.tinta }}>{title}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 4 }}>{description}</Text>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color: detailColor, marginTop: 6 }}>{detail}</Text>
      </View>
    </Pressable>
  );
}

const Divider = () => <View style={{ height: 1, backgroundColor: "rgba(26,20,16,0.15)" }} />;

function officialDetail(d: DeckInfo) {
  if (d.status !== "publicado") return "Em breve";
  const count = `${d.cardCount} cartas`;
  if (d.isFree) return `${count} · grátis`;
  if (d.unlocked) return count;
  return `${count} · ${formatPrice(d.priceCents)}`;
}

export default function DeckList() {
  const router = useRouter();
  const { catalog, customDecks, quota, online } = useContent();
  const [buying, setBuying] = useState<DeckInfo | "extra" | null>(null);

  // Disponíveis primeiro, depois os pagos, por fim os que estão por vir
  const rank = (d: DeckInfo) => (d.status !== "publicado" ? 2 : d.unlocked ? 0 : 1);
  const official = [...catalog].sort((a, b) => rank(a) - rank(b));
  const canCreate = quota.used < quota.allowed;

  return (
    <ScreenView background={colors.mesa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}>
        <Header title="Escolha o baralho" subtitle="Cada um esquenta a noite de um jeito." backLabel="Início" />

        {hasApi && !online ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.tintaSuave, marginBottom: 6 }}>
            Sem conexão: mostrando o que está salvo no celular.
          </Text>
        ) : null}

        {official.map((d, i) => (
          <View key={d.id}>
            {i > 0 ? <Divider /> : null}
            <Row
              color={d.color}
              title={d.name}
              description={d.description}
              detail={officialDetail(d)}
              detailColor={d.status === "publicado" ? d.color : colors.tintaSuave}
              faded={d.status !== "publicado"}
              label={`${d.name}. ${d.description}. ${officialDetail(d)}`}
              onPress={
                d.status !== "publicado"
                  ? undefined
                  : d.unlocked
                    ? () => router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: d.id } })
                    : () => setBuying(d)
              }
            />
          </View>
        ))}

        <Text style={{ fontFamily: fonts.slab, fontSize: 26, color: colors.tinta, marginTop: 30 }}>Do seu grupo</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 4, marginBottom: 4 }}>
          Escreva as cartas com as piadas internas da turma. Até {quota.maxCardsPerDeck} cartas por baralho.
        </Text>

        {customDecks.map((d) => (
          <View key={d.id}>
            <Divider />
            <Row
              color={d.color}
              title={d.name}
              description="Baralho do seu grupo"
              detail={`${d.cards.length} de ${quota.maxCardsPerDeck} cartas`}
              detailColor={d.color}
              label={`${d.name}, baralho do seu grupo, ${d.cards.length} cartas`}
              onPress={() => router.push({ pathname: "/meus-baralhos/[id]", params: { id: d.id } })}
            />
          </View>
        ))}

        <Divider />
        <Row
          color={colors.tinta}
          dashed
          title={customDecks.length ? "Criar outro baralho" : "Criar baralho do grupo"}
          description={canCreate ? "O primeiro é por nossa conta." : "Cada baralho extra é uma compra única."}
          detail={canCreate ? "Grátis" : formatPrice(EXTRA_DECK_PRICE_CENTS)}
          detailColor={colors.tinta}
          label="Criar baralho do grupo"
          onPress={() => (canCreate ? router.push("/meus-baralhos/novo") : setBuying("extra"))}
        />
      </ScrollView>

      <PurchaseSheet
        visible={buying !== null}
        onClose={() => setBuying(null)}
        title={buying === "extra" ? "Baralho extra" : (buying?.name ?? "")}
        description={
          buying === "extra"
            ? `Mais um baralho do seu grupo, com até ${quota.maxCardsPerDeck} cartas.`
            : (buying?.description ?? "")
        }
        detail={buying && buying !== "extra" ? `${buying.cardCount} cartas` : undefined}
        color={buying === "extra" ? colors.tinta : (buying?.color ?? colors.lata)}
        priceCents={buying === "extra" ? EXTRA_DECK_PRICE_CENTS : (buying?.priceCents ?? null)}
      />
    </ScreenView>
  );
}

