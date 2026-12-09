import type { BottomTabBarProps } from "expo-router/tabs";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../theme";
import { FIT_ONE } from "../lib/text";

/** Altura que as telas das abas reservam embaixo pra barra não cobrir conteúdo */
export const TAB_BAR_SPACE = 104;

/** Barra de navegação em pílula preta, flutuando sobre a tela. */
export function FloatingTabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom, 12) + 4, alignItems: "center" }}
    >
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          backgroundColor: colors.preto,
          borderRadius: 999,
          padding: 6,
          gap: 4,
          width: "88%",
          maxWidth: 420,
          shadowColor: colors.preto,
          shadowOpacity: 0.25,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 12,
        }}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const options = descriptors[route.key].options;
          const label = typeof options.title === "string" ? options.title : route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              testID={`aba-${route.name}`}
              onPress={() => {
                if (!focused) navigateToTab(route.key);
              }}
              style={{
                flex: 1,
                height: 46,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: focused ? colors.branco : "transparent",
                paddingHorizontal: 8,
              }}
            >
              <Text {...FIT_ONE} style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color: focused ? colors.preto : "rgba(255,255,255,0.72)" }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
