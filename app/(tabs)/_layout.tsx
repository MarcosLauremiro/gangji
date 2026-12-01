import { Redirect } from "expo-router";
import { Tabs } from "expo-router/tabs";
import { FloatingTabBar } from "../../components/FloatingTabBar";
import { useGame } from "../../context/GameContext";

export default function TabsLayout() {
  const { hydrated, isAdultConfirmed } = useGame();

  // Primeira vez no app: boas-vindas com a confirmação de 18+
  if (!hydrated) return null;
  if (!isAdultConfirmed) return <Redirect href="/boas-vindas" />;

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <FloatingTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: "Jogar" }} />
      <Tabs.Screen name="grupo" options={{ title: "Do grupo" }} />
      <Tabs.Screen name="ajustes" options={{ title: "Ajustes" }} />
    </Tabs>
  );
}
