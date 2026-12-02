import Constants from "expo-constants";
import { useState } from "react";
import { Alert, DevSettings, Linking, Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { TAB_BAR_SPACE } from "../../components/FloatingTabBar";
import { Mascot } from "../../components/Mascot";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { useGame } from "../../context/GameContext";
import { clearAll } from "../../lib/storage";
import { colors, fonts } from "../../theme";

const IDEA_FORM_URL = "https://tally.so/r/lbAQ1v";
const FEEDBACK_FORM_URL = "https://tally.so/r/obBZlM";

function Row({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.branco, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
      {children}
    </View>
  );
}

function ToggleRow({ title, text, value, onChange }: { title: string; text: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }}>{title}</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pretoSuave }}>{text}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "rgba(17,17,17,0.2)", true: colors.preto }}
        thumbColor={colors.branco}
        accessibilityLabel={title}
      />
    </Row>
  );
}

function LinkRow({ title, url }: { title: string; url: string }) {
  return (
    <Pressable onPress={() => Linking.openURL(url)} accessibilityRole="link">
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.7 : 1 }}>
          <Row>
            <Text style={{ flex: 1, fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }}>{title}</Text>
            <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.preto }}>›</Text>
          </Row>
        </View>
      )}
    </Pressable>
  );
}

/** Só em desenvolvimento: apaga tudo e reabre o app como na primeira vez. */
async function resetApp() {
  await clearAll();
  if (Platform.OS === "web") window.location.reload();
  else DevSettings.reload();
}

function confirmReset() {
  if (Platform.OS === "web") return void resetApp();
  Alert.alert("Zerar o app?", "Apaga baralhos do grupo, ajustes e a confirmação de idade deste aparelho.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Zerar", style: "destructive", onPress: () => void resetApp() },
  ]);
}

/** Aba Ajustes: som, música e contato. */
export default function SettingsTab() {
  const { settings, setSettings } = useGame();
  const { storeAvailable, restorePurchases } = useContent();
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  const restore = async () => {
    setRestoring(true);
    setRestoreMsg(null);
    const r = await restorePurchases();
    setRestoring(false);
    setRestoreMsg(r.ok ? "Pronto: suas compras estão liberadas neste celular." : r.message);
  };
  const version = Constants.expoConfig?.version ?? "";

  return (
    <ScreenView background={colors.amarelo}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: TAB_BAR_SPACE + 10, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 44, color: colors.preto }} accessibilityRole="header">
            Ajustes
          </Text>
          <Mascot color={colors.lima} face="uau" arms="cima" size={40} rotate={-6} />
        </View>

        <ToggleRow
          title="Música de fundo"
          text="Bem baixinha, pra dar clima."
          value={settings.music}
          onChange={(v) => setSettings({ ...settings, music: v })}
        />
        <ToggleRow
          title="Som das cartas"
          text="Barulhinho ao passar a vez. Respeita o modo silencioso."
          value={settings.sound}
          onChange={(v) => setSettings({ ...settings, sound: v })}
        />
        {storeAvailable ? (
          <Pressable onPress={restore} disabled={restoring} accessibilityRole="button">
            {({ pressed }) => (
              <View style={{ opacity: pressed || restoring ? 0.7 : 1 }}>
                <Row>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }}>
                      {restoring ? "Restaurando…" : "Restaurar compras"}
                    </Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pretoSuave }}>
                      {restoreMsg ?? "Trocou de celular? Libera de novo os baralhos que você comprou."}
                    </Text>
                  </View>
                </Row>
              </View>
            )}
          </Pressable>
        ) : null}
        <LinkRow title="Mandar ideia de carta" url={IDEA_FORM_URL} />
        <LinkRow title="Contar o que achou do jogo" url={FEEDBACK_FORM_URL} />

        {__DEV__ ? (
          <Pressable onPress={confirmReset} accessibilityRole="button" testID="zerar-app">
            {({ pressed }) => (
              <View
                style={{
                  opacity: pressed ? 0.7 : 1,
                  borderRadius: 24,
                  borderWidth: 2.5,
                  borderStyle: "dashed",
                  borderColor: colors.preto,
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                }}
              >
                <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }}>Zerar o app</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pretoSuave }}>
                  Só em desenvolvimento. Abre de novo como na primeira vez.
                </Text>
              </View>
            )}
          </Pressable>
        ) : null}

        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.pretoSuave, textAlign: "center", marginTop: 10 }}>
          Vira!, versão beta {version}
        </Text>
      </ScrollView>
    </ScreenView>
  );
}
