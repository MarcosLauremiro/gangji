import { StyleProp, Text, View, ViewStyle } from "react-native";
import { colors, fonts } from "../theme";
import { useT } from "../context/LanguageContext";
import { CAPPED } from "../lib/text";

const CARD_RADIUS = 22;

type FaceProps = {
  title: string;
  text: string;
  points: number;
  /** Doses da carta; null quando a partida é sem bebida */
  doses: number | null;
  accent: string;
  /** Crédito de carta sugerida pela comunidade, ex.: "@fulano" */
  credit?: string | null;
  style?: StyleProp<ViewStyle>;
};

function CornerIndex({ value, unit, accent, flipped }: { value: number; unit: string; accent: string; flipped?: boolean }) {
  return (
    <View
      style={{
        position: "absolute",
        alignItems: "center",
        ...(flipped
          ? { bottom: 14, right: 16 }
          : { top: 14, left: 16 }),
      }}
    >
      <Text {...CAPPED} style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 41, color: accent }}>{value}</Text>
      <Text {...CAPPED} style={{ fontFamily: fonts.bodyBlack, fontSize: 12, color: accent, marginTop: -2 }}>{unit}</Text>
    </View>
  );
}

/** Frente da carta: o desafio, com pontos e doses nos cantos como num baralho. */
export function CardFace({ title, text, points, doses, accent, credit, style }: FaceProps) {
  const t = useT();
  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: colors.louca,
          borderRadius: CARD_RADIUS,
          paddingHorizontal: 28,
          paddingVertical: 76,
          justifyContent: "center",
          shadowColor: "#000",
          shadowOpacity: 0.35,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 12,
        },
        style,
      ]}
      accessible
      accessibilityLabel={`${title}. ${text}. ${t(points === 1 ? "carta.vale1" : "carta.vale", { n: points })}${doses ? `. ${t(doses === 1 ? "carta.ouBeba1" : "carta.ouBeba", { n: doses })}` : ""}.`}
    >
      <CornerIndex value={points} unit={points === 1 ? t("carta.pt") : t("carta.pts")} accent={accent} />
      {doses !== null ? (
        <CornerIndex value={doses} unit={doses === 1 ? t("carta.dose") : t("carta.doses")} accent={colors.tinta} flipped />
      ) : (
        <CornerIndex value={points} unit={points === 1 ? t("carta.pt") : t("carta.pts")} accent={accent} flipped />
      )}

      <Text style={{ fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.tinta, marginBottom: 16 }}>
        {title}
      </Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 22, lineHeight: 31, color: colors.tinta }}>{text}</Text>
      {credit ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.tintaSuave, marginTop: 14 }}>{t("carta.comunidade", { nome: credit })}</Text>
      ) : null}
    </View>
  );
}

/** Verso da carta, na cor do baralho, com moldura e o "V" do Vira!. */
export function CardBack({
  color,
  style,
  small: smallProp,
  tiny,
}: {
  color: string;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  /** Cartinha minúscula, ex.: puxador da barra de cartas */
  tiny?: boolean;
}) {
  const small = smallProp || tiny;
  const inset = tiny ? 3 : small ? 7 : 12;
  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: color,
          borderRadius: tiny ? 7 : small ? 14 : CARD_RADIUS,
          padding: inset,
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        },
        style,
      ]}
    >
      <View
        style={{
          flex: 1,
          borderRadius: tiny ? 5 : small ? 9 : 14,
          borderWidth: tiny ? 1 : 2,
          borderColor: "rgba(251,250,247,0.6)",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {[-1, 1].map((dir) => (
          <View
            key={dir}
            style={{
              position: "absolute",
              width: tiny ? 26 : small ? 70 : 180,
              height: tiny ? 26 : small ? 70 : 180,
              borderWidth: 2,
              borderColor: "rgba(251,250,247,0.18)",
              transform: [{ rotate: "45deg" }, { scale: dir === 1 ? 1 : 0.6 }],
            }}
          />
        ))}
        <Text style={{ fontFamily: fonts.display, fontSize: tiny ? 15 : small ? 30 : 72, color: colors.louca }}>V</Text>
      </View>
    </View>
  );
}
