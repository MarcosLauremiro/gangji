import { Text, View } from "react-native";
import { chipInk, fonts } from "../theme";
import { FIT_ONE } from "../lib/text";

type ChipProps = {
  color: string;
  /** Letra ou número no centro da ficha */
  label: string;
  size?: number;
  /** Ficha em destaque (jogador da vez) */
  active?: boolean;
};

/** Ficha de jogador, no formato de ficha de pôquer com anel tracejado. */
export function Chip({ color, label, size = 44, active }: ChipProps) {
  const ink = chipInk(color);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: active ? 3 : 1.5,
        borderColor: active ? "#FBFAF7" : "rgba(26,20,16,0.35)",
        shadowColor: "#000",
        shadowOpacity: 0.25,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      <View
        style={{
          position: "absolute",
          width: size * 0.74,
          height: size * 0.74,
          borderRadius: size,
          borderWidth: 2,
          borderStyle: "dashed",
          borderColor: ink,
          opacity: 0.35,
        }}
      />
      <Text {...FIT_ONE} style={{ fontFamily: fonts.display, fontSize: size * 0.38, color: ink }}>{label}</Text>
    </View>
  );
}
