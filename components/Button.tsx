import { Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { colors, fonts } from "../theme";
import { CAPPED, FIT_ONE } from "../lib/text";

type Variant = "preto" | "branco" | "contorno" | "contorno-claro" | "vidro";

const VARIANTS: Record<Variant, { bg: string; ink: string; border?: string }> = {
  preto: { bg: colors.preto, ink: colors.branco },
  branco: { bg: colors.branco, ink: colors.preto },
  contorno: { bg: "transparent", ink: colors.preto, border: colors.preto },
  "contorno-claro": { bg: "transparent", ink: colors.branco, border: "rgba(255,255,255,0.7)" },
  vidro: { bg: colors.vidro, ink: colors.branco },
};

type ButtonProps = {
  label: string;
  /** Texto menor ao lado do rótulo, ex.: "+5" */
  detail?: string;
  onPress: () => void;
  variant?: Variant;
  size?: "md" | "lg";
  disabled?: boolean;
  /** Sombra discreta pra cima, pra destacar o botão do que está atrás dele */
  raised?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Botão em pílula. Ao pressionar, encolhe um pouquinho. */
export function Button({ label, detail, onPress, variant = "preto", size = "md", disabled, raised, style, testID }: ButtonProps) {
  const v = VARIANTS[variant];
  const height = size === "lg" ? 62 : 54;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[
        { opacity: disabled ? 0.4 : 1, borderRadius: 999 },
        raised && {
          shadowColor: colors.preto,
          shadowOpacity: 0.35,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -3 },
          elevation: 10,
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <View
          style={{
            height,
            borderRadius: 999,
            backgroundColor: v.bg,
            borderWidth: v.border ? 2.5 : 0,
            borderColor: v.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 16,
            gap: 6,
            transform: [{ scale: pressed && !disabled ? 0.97 : 1 }],
          }}
        >
          <Text {...FIT_ONE} style={{ flexShrink: 1, fontFamily: fonts.display, fontSize: size === "lg" ? 22 : 19, lineHeight: size === "lg" ? 30 : 26, color: v.ink }}>
            {label}
          </Text>
          {detail ? (
            <Text numberOfLines={1} {...CAPPED} style={{ flexShrink: 0, fontFamily: fonts.bodyBlack, fontSize: 14, color: v.ink, opacity: 0.75 }}>
              {detail}
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}
