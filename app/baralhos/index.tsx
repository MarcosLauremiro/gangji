import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { Header } from "../../components/Header";
import { CardBack } from "../../components/PlayingCard";
import { ScreenView } from "../../components/ScreenView";
import { Deck, decks } from "../../data/decks";
import { colors, fonts } from "../../theme";

/** Montinho de cartas: o verso do baralho com duas cartas tortas por baixo. */
function DeckStack({ color }: { color: string }) {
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

function DeckRow({ deck, onPress }: { deck: Deck; onPress: () => void }) {
  const available = !!deck.launched && deck.cards.length > 0;
  return (
    <Pressable
      onPress={onPress}
      disabled={!available}
      accessibilityRole="button"
      accessibilityState={{ disabled: !available }}
      accessibilityLabel={`${deck.name}. ${deck.description}. ${available ? `${deck.cards.length} cartas` : "Em breve"}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 20,
        paddingVertical: 18,
        opacity: available ? (pressed ? 0.7 : 1) : 0.4,
      })}
    >
      <DeckStack color={deck.color} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.slab, fontSize: 22, lineHeight: 27, color: colors.tinta }}>{deck.name}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 4 }}>
          {deck.description}
        </Text>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color: available ? deck.color : colors.tintaSuave, marginTop: 6 }}>
          {available ? `${deck.cards.length} cartas` : "Em breve"}
        </Text>
      </View>
    </Pressable>
  );
}

export default function DeckList() {
  const router = useRouter();
  // Baralhos disponíveis primeiro, os que estão por vir no fim
  const sorted = [...decks].sort((a, b) => Number(!!b.launched) - Number(!!a.launched));

  return (
    <ScreenView background={colors.mesa}>
      <FlatList
        data={sorted}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
        ListHeaderComponent={<Header title="Escolha o baralho" subtitle="Cada um esquenta a noite de um jeito." backLabel="Início" />}
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: "rgba(26,20,16,0.15)" }} />}
        renderItem={({ item }) => (
          <DeckRow deck={item} onPress={() => router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: item.id } })} />
        )}
      />
    </ScreenView>
  );
}
