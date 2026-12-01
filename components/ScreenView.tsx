import React from "react";
import { StatusBar, StyleProp, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ScreenViewProps = {
  children: React.ReactNode;
  /** Cor de fundo da tela */
  background: string;
  /** Texto da barra de status claro (fundos escuros) ou escuro (fundos claros) */
  statusBar?: "light" | "dark";
  style?: StyleProp<ViewStyle>;
};

export function ScreenView({ children, background, statusBar = "dark", style }: ScreenViewProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        { flex: 1, backgroundColor: background, paddingTop: insets.top, paddingBottom: insets.bottom },
        style,
      ]}
    >
      <StatusBar barStyle={statusBar === "light" ? "light-content" : "dark-content"} />
      {children}
    </View>
  );
}
