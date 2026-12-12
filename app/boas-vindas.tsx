import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, useReducedMotion } from "react-native-reanimated";
import { Button } from "../components/Button";
import { Mascot } from "../components/Mascot";
import { ScreenView } from "../components/ScreenView";
import { useGame } from "../context/GameContext";
import { useT } from "../context/LanguageContext";
import { colors, fonts } from "../theme";

const STEPS = [colors.lima, colors.rosa, colors.roxo] as const;

function Dots({ step, light }: { step: number; light?: boolean }) {
  const t = useT();
  const on = light ? colors.branco : colors.preto;
  const off = light ? "rgba(255,255,255,0.4)" : "rgba(17,17,17,0.25)";
  return (
    <View style={{ flexDirection: "row", gap: 6, justifyContent: "center", marginVertical: 16 }} accessibilityLabel={t("boasVindas.etapa", { n: step + 1 })}>
      {STEPS.map((_, i) => (
        <View key={i} style={{ width: i === step ? 22 : 8, height: 8, borderRadius: 8, backgroundColor: i === step ? on : off }} />
      ))}
    </View>
  );
}

/** Cartinha branca de exemplo, pra tela 2. */
function SampleCard({ label, text, rotate, accent }: { label: string; text: string; rotate: number; accent: string }) {
  return (
    <View
      style={{
        width: 210,
        backgroundColor: colors.branco,
        borderRadius: 24,
        padding: 18,
        transform: [{ rotate: `${rotate}deg` }],
        shadowColor: colors.preto,
        shadowOpacity: 0.18,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
    >
      <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 12, color: accent }}>{label}</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 24, color: colors.preto, marginTop: 4 }}>{text}</Text>
    </View>
  );
}

export default function Welcome() {
  const router = useRouter();
  /** Veio de um convite de sala: depois da confirmação, segue pra entrar nela */
  const { sala } = useLocalSearchParams<{ sala?: string }>();
  const { confirmAdult } = useGame();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [isMinor, setMinor] = useState(false);
  const t = useT();

  const finish = () => {
    confirmAdult();
    if (sala) router.replace({ pathname: "/sala", params: { c: sala } });
    else router.replace("/");
  };

  const enter = reduceMotion ? undefined : FadeIn.duration(260);
  const exit = reduceMotion ? undefined : FadeOut.duration(120);

  return (
    <ScreenView background={STEPS[step]} statusBar={step === 2 ? "light" : "dark"}>
      <Animated.View key={step} entering={enter} exiting={exit} style={{ flex: 1, paddingHorizontal: 24, paddingBottom: 18 }}>
        {step < 2 ? (
          <Pressable onPress={() => setStep(2)} hitSlop={12} style={{ alignSelf: "flex-end", paddingVertical: 8 }} accessibilityRole="button">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.preto }}>{t("boasVindas.pular")}</Text>
          </Pressable>
        ) : (
          <View style={{ height: 36 }} />
        )}

        {step === 0 ? (
          <>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", flexDirection: "row" }}>
              <Mascot color={colors.rosa} face="pisca" size={80} rotate={-12} />
              <View style={{ marginHorizontal: -22, zIndex: 2 }}>
                <Mascot color={colors.amarelo} face="feliz" arms="cima" size={108} />
              </View>
              <Mascot color={colors.roxo} face="topa" arms="aceno" size={80} rotate={12} />
            </View>
            <Dots step={0} />
            <Text style={{ fontFamily: fonts.display, fontSize: 42, lineHeight: 50, color: colors.preto, textAlign: "center" }}>
              {t("boasVindas.titulo1")}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.preto, textAlign: "center", marginTop: 10, marginBottom: 24 }}>
              {t("boasVindas.texto1")}
            </Text>
            <Button label={t("boasVindas.comecar")} size="lg" onPress={() => setStep(1)} testID="boas-vindas-comecar" />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <View style={{ marginBottom: 4, marginLeft: -70 }}>
                <SampleCard label={t("boasVindas.exemploDesafio")} text={t("boasVindas.exemploDesafioTexto")} rotate={-8} accent={colors.azul} />
              </View>
              <View style={{ marginRight: -70, zIndex: 2 }}>
                <SampleCard label={t("boasVindas.exemploVotacao")} text={t("boasVindas.exemploVotacaoTexto")} rotate={6} accent={colors.roxo} />
              </View>
            </View>
            <Dots step={1} />
            <Text style={{ fontFamily: fonts.display, fontSize: 42, lineHeight: 50, color: colors.preto, textAlign: "center" }}>
              {t("boasVindas.titulo2")}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.preto, textAlign: "center", marginTop: 10, marginBottom: 24 }}>
              {t("boasVindas.texto2")}
            </Text>
            <Button label={t("boasVindas.continuar")} size="lg" onPress={() => setStep(2)} testID="boas-vindas-continuar" />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Mascot color={colors.amarelo} face="uau" arms="cima" size={110} rotate={-4} />
            </View>
            <Dots step={2} light />
            <Text style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 48, color: colors.branco, textAlign: "center" }}>
              {t("boasVindas.titulo3")}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.branco, textAlign: "center", marginTop: 10, marginBottom: 24 }}>
              {isMinor
                ? t("boasVindas.texto3Menor")
                : t("boasVindas.texto3")}
            </Text>
            {isMinor ? null : (
              <View style={{ gap: 10 }}>
                <Button label={t("boasVindas.souMaior")} size="lg" variant="branco" onPress={finish} testID="confirmar-idade" />
                <Button label={t("boasVindas.souMenor")} variant="contorno-claro" onPress={() => setMinor(true)} />
              </View>
            )}
          </>
        ) : null}
      </Animated.View>
    </ScreenView>
  );
}
