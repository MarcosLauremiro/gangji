import { Pressable, Text, View } from "react-native";
import { colors, fonts, inkOn } from "../theme";
import { FIT_ONE } from "../lib/text";

type DeckTileProps = {
  title: string;
  detail: string;
  color: string;
  /** Pílula preta no canto, ex.: preço */
  tag?: string;
  faded?: boolean;
  dashed?: boolean;
  onPress?: () => void;
  testID?: string;
};

/** Bloco de cor sólida de um baralho, na grade da aba Jogar e Do grupo. */
export function DeckTile({ title, detail, color, tag, faded, dashed, onPress, testID }: DeckTileProps) {
  const ink = dashed || faded ? colors.preto : inkOn(color);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}${tag ? `. ${tag}` : ""}`}
      style={({ pressed }) => ({
        flexBasis: "47%",
        flexGrow: 1,
        minHeight: 128,
        borderRadius: 28,
        padding: 16,
        justifyContent: "space-between",
        backgroundColor: dashed ? "transparent" : faded ? "rgba(17,17,17,0.1)" : color,
        borderWidth: dashed ? 2.5 : 0,
        borderStyle: "dashed",
        borderColor: colors.preto,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Text style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: ink }}>{title}</Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 6, marginTop: 10 }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: ink, opacity: 0.9, flexShrink: 1 }}>{detail}</Text>
        {tag ? (
          <View style={{ backgroundColor: colors.preto, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text {...FIT_ONE} style={{ fontFamily: fonts.bodyBlack, fontSize: 12, color: colors.branco }}>{tag}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
