import {
  Figtree_500Medium,
  Figtree_700Bold,
  Figtree_800ExtraBold,
} from "@expo-google-fonts/figtree";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AppUpdates } from "../components/AppUpdates";
import { BackgroundMusic } from "../components/BackgroundMusic";
import { ContentProvider } from "../context/ContentContext";
import { GameProvider } from "../context/GameContext";
import { LanguageProvider } from "../context/LanguageContext";
import { RoomProvider } from "../context/RoomContext";
import { runDevResetOnce } from "../lib/storage";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // Baloo 2 com métricas verticais ajustadas (acentos não cortam no iPhone)
    ViraDisplay: require("./assets/fonts/ViraDisplay-ExtraBold.ttf"),
    Figtree_500Medium,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });

  // Em desenvolvimento, zera o app uma vez antes de ler qualquer coisa salva
  const [resetDone, setResetDone] = useState(!__DEV__);
  useEffect(() => {
    if (__DEV__) runDevResetOnce().finally(() => setResetDone(true));
  }, []);

  const ready = (fontsLoaded || !!fontError) && resetDone;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LanguageProvider>
      <ContentProvider>
        <GameProvider>
          <RoomProvider>
            <BackgroundMusic />
            <AppUpdates />
            <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }} />
          </RoomProvider>
        </GameProvider>
      </ContentProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}
