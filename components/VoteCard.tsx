import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { Player } from "../context/GameContext";
import { GameCard } from "../lib/types";
import { colors, fonts } from "../theme";
import { Button } from "./Button";
import { Mascot } from "./Mascot";

type VoteCardProps = {
  card: GameCard;
  players: Player[];
  withDrinks: boolean;
  /** A roda escolheu alguém */
  onChosen: (playerId: string) => void;
};

/**
 * Carta "Quem é mais provável": todo mundo aponta ao mesmo tempo
 * e quem segura o celular marca quem a roda escolheu.
 */
export function VoteCard({ card, players, withDrinks, onChosen }: VoteCardProps) {
  const reduceMotion = useReducedMotion();
  const [chosen, setChosen] = useState<string | null>(null);
  const chosenName = players.find((p) => p.id === chosen)?.name;
  const doses = card.doses ?? 1;

  const confirmLabel = !chosenName
    ? "Escolha quem a roda apontou"
    : withDrinks
      ? `${chosenName} bebe ${doses} ${doses === 1 ? "dose" : "doses"}`
      : `+1 de mais provável pra ${chosenName}`;

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(240)} style={{ flex: 1 }}>
      <View style={{ alignSelf: "flex-start", backgroundColor: colors.branco, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12 }}>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.roxo }}>Votação</Text>
      </View>

      <View
        style={{
          backgroundColor: colors.branco,
          borderRadius: 28,
          padding: 22,
          shadowColor: colors.preto,
          shadowOpacity: 0.2,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 10 },
          elevation: 10,
        }}
        accessible
        accessibilityLabel={`Quem é mais provável de ${card.text}`}
      >
        <View style={{ position: "absolute", right: -8, top: -44 }}>
          <Mascot color={colors.amarelo} face="uau" arms="cima" size={46} rotate={14} />
        </View>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.roxo }}>Quem é mais provável de…</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.preto, marginTop: 6 }}>{card.text}</Text>
      </View>

      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.branco, marginTop: 18, marginBottom: 12 }}>
        Contem até 3 e apontem. Quem a roda escolheu?
      </Text>

      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {players.map((p) => {
          const selected = p.id === chosen;
          return (
            <Pressable
              key={p.id}
              onPress={() => setChosen(p.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              testID={`voto-${p.name}`}
              style={{
                flexBasis: "47%",
                flexGrow: 1,
                height: 50,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? colors.branco : colors.vidro,
                borderWidth: selected ? 3 : 0,
                borderColor: colors.preto,
              }}
            >
              <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: selected ? colors.preto : colors.branco }}>
                {p.name}
                {selected ? " ✓" : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />
      <Button
        label={confirmLabel}
        size="lg"
        onPress={() => chosen && onChosen(chosen)}
        disabled={!chosen}
        testID="confirmar-voto"
      />
    </Animated.View>
  );
}
