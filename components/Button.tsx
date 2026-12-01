import { Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { colors, fonts } from "../theme";

type Variant = "lata" | "mesa" | "louca" | "contorno" | "contorno-claro";

const VARIANTS: Record<Variant, { bg: string; edge: string; ink: string; border?: string }> = {
  lata: { bg: colors.lata, edge: "#8E1610", ink: colors.louca },
  mesa: { bg: colors.mesa, edge: "#A87A00", ink: colors.tinta },
  louca: { bg: colors.louca, edge: "#B9B1A6", ink: colors.tinta },
  contorno: { bg: "transparent", edge: "transparent", ink: colors.tinta, border: colors.tinta },
  "contorno-claro": { bg: "transparent", edge: "transparent", ink: colors.louca, border: "rgba(251,250,247,0.55)" },
};

type ButtonProps = {
  label: string;
  /** Texto menor ao lado do rótulo, ex.: "+5 pts" */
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

/**
 * Botão com "borda de baixo" grossa, o mesmo relevo do logo.
 * Ao pressionar, ele afunda: a borda some e o botão desce.
 */
export function Button({ label, detail, onPress, variant = "lata", size = "md", disabled, raised, style, testID }: ButtonProps) {
  const v = VARIANTS[variant];
  const height = size === "lg" ? 64 : 54;
  const edge = v.border ? 0 : 5;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[
        { opacity: disabled ? 0.45 : 1 },
        raised && {
          shadowColor: colors.tinta,
          shadowOpacity: 0.45,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: -4 },
          elevation: 10,
          borderRadius: 16,
        },
        style,
      ]}
    >
      {({ pressed }) => (
        <View
          style={{
            height: height + edge,
            borderRadius: 16,
            backgroundColor: v.edge,
            paddingTop: pressed && !disabled ? edge : 0,
          }}
        >
          <View
            style={{
              height,
              borderRadius: 16,
              backgroundColor: v.bg,
              borderWidth: v.border ? 2 : 0,
              borderColor: v.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 12,
              gap: 8,
            }}
          >
            <Text style={{ fontFamily: fonts.slab, fontSize: size === "lg" ? 22 : 18, color: v.ink }}>{label}</Text>
            {detail ? (
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color: v.ink, opacity: 0.75 }}>{detail}</Text>
            ) : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
