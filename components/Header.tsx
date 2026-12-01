import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { colors, fonts } from "../theme";

type HeaderProps = {
  title: string;
  subtitle?: string;
  backLabel?: string;
  ink?: string;
};

export function Header({ title, subtitle, backLabel = "Voltar", ink = colors.tinta }: HeaderProps) {
  const router = useRouter();
  return (
    <View style={{ paddingTop: 8, paddingBottom: 18 }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        accessibilityRole="button"
        hitSlop={12}
        style={{ alignSelf: "flex-start", paddingVertical: 6 }}
      >
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: ink }}>‹ {backLabel}</Text>
      </Pressable>
      <Text style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 42, color: ink, marginTop: 10 }}>{title}</Text>
      {subtitle ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: ink, opacity: 0.75, marginTop: 4 }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}
