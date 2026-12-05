import { Pressable, View } from "react-native";
import { useT } from "../context/LanguageContext";
import { colors } from "../theme";

/** Cores que funcionam no verso da carta e no fundo amarelo */
export const DECK_COLORS = ["#D7261E", "#1D4E9E", "#5B2A6E", "#17402E", "#E0662B", "#2BA6B5", "#E25D9A", "#1A1410"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const t = useT();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {DECK_COLORS.map((c) => {
        const selected = c === value;
        return (
          <Pressable
            key={c}
            onPress={() => onChange(c)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t("comum.cor", { cor: c })}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: c,
              borderWidth: selected ? 4 : 0,
              borderColor: colors.louca,
              shadowColor: colors.tinta,
              shadowOpacity: selected ? 0.35 : 0,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
              elevation: selected ? 4 : 0,
            }}
          />
        );
      })}
    </View>
  );
}
