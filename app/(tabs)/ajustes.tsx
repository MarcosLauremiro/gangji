import Constants from "expo-constants";
import { useState } from "react";
import { Alert, DevSettings, Linking, Platform, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { TAB_BAR_SPACE } from "../../components/FloatingTabBar";
import { Mascot } from "../../components/Mascot";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { useGame } from "../../context/GameContext";
import { LangPref, tr, useLanguage } from "../../context/LanguageContext";
import { LANG_NAMES, LANGS } from "../../lib/i18n";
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
  Alert.alert(tr("ajustes.zerarPergunta"), tr("ajustes.zerarAviso"), [
    { text: tr("ajustes.cancelar"), style: "cancel" },
    { text: tr("ajustes.zerarBotao"), style: "destructive", onPress: () => void resetApp() },
  ]);
}

/** Escolha do idioma: automático (o do celular) ou um fixo */
function LanguageRow() {
  const { pref, setPref, t } = useLanguage();
  const options: { value: LangPref; label: string }[] = [
    { value: "auto", label: t("ajustes.idiomaAuto") },
    ...LANGS.map((l) => ({ value: l as LangPref, label: LANG_NAMES[l] })),
  ];
  return (
    <View style={{ backgroundColor: colors.branco, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 16, gap: 10 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }} accessibilityRole="header">
        {t("ajustes.idioma")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = pref === o.value;
          return (
            <Pressable
              key={o.value}
              onPress={() => setPref(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              testID={`idioma-${o.value}`}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 999,
                borderWidth: 2,
                borderColor: colors.preto,
                backgroundColor: on ? colors.preto : "transparent",
              }}
            >
              <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color: on ? colors.branco : colors.preto }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Aba Ajustes: idioma, som, música e contato. */
export default function SettingsTab() {
  const { settings, setSettings } = useGame();
  const { storeAvailable, restorePurchases } = useContent();
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const { t } = useLanguage();

  const restore = async () => {
    setRestoring(true);
    setRestoreMsg(null);
    const r = await restorePurchases();
    setRestoring(false);
    setRestoreMsg(r.ok ? t("ajustes.restaurado") : r.message);
  };
  const version = Constants.expoConfig?.version ?? "";

  return (
    <ScreenView background={colors.amarelo}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: TAB_BAR_SPACE + 10, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 44, color: colors.preto }} accessibilityRole="header">
            {t("abas.ajustes")}
          </Text>
          <Mascot color={colors.lima} face="uau" arms="cima" size={40} rotate={-6} />
        </View>

        <LanguageRow />
        <ToggleRow
          title={t("ajustes.musica")}
          text={t("ajustes.musicaTexto")}
          value={settings.music}
          onChange={(v) => setSettings({ ...settings, music: v })}
        />
        <ToggleRow
          title={t("ajustes.som")}
          text={t("ajustes.somTexto")}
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
                      {restoring ? t("ajustes.restaurando") : t("ajustes.restaurar")}
                    </Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pretoSuave }}>
                      {restoreMsg ?? t("ajustes.restaurarTexto")}
                    </Text>
                  </View>
                </Row>
              </View>
            )}
          </Pressable>
        ) : null}
        <LinkRow title={t("ajustes.ideia")} url={IDEA_FORM_URL} />
        <LinkRow title={t("ajustes.feedback")} url={FEEDBACK_FORM_URL} />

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
                <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }}>{t("ajustes.zerar")}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.pretoSuave }}>
                  {t("ajustes.zerarTexto")}
                </Text>
              </View>
            )}
          </Pressable>
        ) : null}

        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.pretoSuave, textAlign: "center", marginTop: 10 }}>
          {t("ajustes.versao", { v: version })}
        </Text>
      </ScrollView>
    </ScreenView>
  );
}
