import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { Player } from "../context/GameContext";
import { GameCard } from "../lib/types";
import { colors, fonts } from "../theme";
import { Button } from "./Button";
import { Mascot } from "./Mascot";
import { useT } from "../context/LanguageContext";
import { plural } from "../lib/i18n";
import { FIT_ONE } from "../lib/text";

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
  const t = useT();
  const [chosen, setChosen] = useState<string | null>(null);
  const chosenName = players.find((p) => p.id === chosen)?.name;
  const doses = card.doses ?? 1;

  const confirmLabel = !chosenName
    ? t("votacao.escolha")
    : withDrinks
      ? `${chosenName} ${plural(t, doses, "votacao.bebe1", "votacao.bebe")}`
      : t("votacao.maisUm", { nome: chosenName });

  return (
    <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(240)} style={{ flex: 1 }}>
      <View style={{ alignSelf: "flex-start", backgroundColor: colors.branco, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12 }}>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: colors.roxo }}>{t("boasVindas.exemploVotacao")}</Text>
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
        accessibilityLabel={`${t("votacao.prefixo")} ${card.text}`}
      >
        <View style={{ position: "absolute", right: -8, top: -44 }}>
          <Mascot color={colors.amarelo} face="uau" arms="cima" size={46} rotate={14} />
        </View>
        <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 15, color: colors.roxo }}>{t("votacao.prefixo")}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.preto, marginTop: 6 }}>{card.text}</Text>
      </View>

      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.branco, marginTop: 18, marginBottom: 12 }}>
        {t("votacao.instrucao")}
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
                paddingHorizontal: 14,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? colors.branco : colors.vidro,
                borderWidth: selected ? 3 : 0,
                borderColor: colors.preto,
              }}
            >
              <Text {...FIT_ONE} style={{ fontFamily: fonts.display, fontSize: 18, lineHeight: 24, color: selected ? colors.preto : colors.branco }}>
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
