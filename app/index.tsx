import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Linking, Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Button } from "../components/Button";
import { CardBack } from "../components/PlayingCard";
import { ScreenView } from "../components/ScreenView";
import { useGame } from "../context/GameContext";
import { colors, fonts } from "../theme";

const IDEA_FORM_URL = "https://tally.so/r/lbAQ1v";

const PULSE_SCALE = 1.06;
const PULSE_MS = 700;

/** O "Vira!" pulsando devagar, como quem chama pra jogar. */
function PulsingWordmark() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0); // 0 = tamanho normal, 1 = maior

  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: PULSE_MS, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: PULSE_MS, easing: Easing.inOut(Easing.sin) })
        ),
        -1
      )
    );
  }, [pulse, reduceMotion]);

  const markStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulse.get(), [0, 1], [1, PULSE_SCALE]) }],
  }));

  return (
    <Animated.View style={markStyle} accessible accessibilityRole="header" accessibilityLabel="Vira!">
      <Image source={require("./assets/images/vira/wordmark.png")} style={{ width: 300, height: 130 }} resizeMode="contain" />
    </Animated.View>
  );
}

/** Três versos de carta abertos em leque, saindo do pé da tela. */
function CardFan() {
  const fan = [
    { color: colors.azulejo, rotate: "-14deg", x: -70 },
    { color: "#5B2A6E", rotate: "12deg", x: 70 },
    { color: colors.lata, rotate: "-1deg", x: 0 },
  ];
  return (
    <View pointerEvents="none" style={{ height: 150, alignItems: "center" }}>
      {fan.map((c) => (
        <View
          key={c.color}
          style={{
            position: "absolute",
            top: 10,
            width: 120,
            height: 170,
            transform: [{ translateX: c.x }, { rotate: c.rotate }],
          }}
        >
          <CardBack color={c.color} small />
        </View>
      ))}
    </View>
  );
}

function AgeGate({ onConfirm }: { onConfirm: () => void }) {
  const [isMinor, setMinor] = useState(false);

  return (
    <View
      style={{
        backgroundColor: colors.louca,
        borderRadius: 22,
        padding: 22,
        gap: 14,
      }}
    >
      <Text style={{ fontFamily: fonts.slab, fontSize: 24, color: colors.tinta }}>Só para maiores de 18</Text>
      {isMinor ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tintaSuave }}>
          O Vira! tem desafios com bebida e conteúdo adulto, então ele fica fechado até você fazer 18.
        </Text>
      ) : (
        <>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tintaSuave }}>
            O Vira! tem desafios com bebida alcoólica e conteúdo adulto. Beba com moderação e nunca dirija depois.
          </Text>
          <Button label="Tenho 18 anos ou mais" onPress={onConfirm} testID="confirmar-idade" />
          <Button label="Sou menor de idade" variant="contorno" onPress={() => setMinor(true)} />
        </>
      )}
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const { isAdultConfirmed, confirmAdult, settings, setSettings } = useGame();
  const version = Constants.expoConfig?.version ?? "";

  return (
    <ScreenView background={colors.mesa}>
      <View style={{ flex: 1, paddingHorizontal: 24 }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <PulsingWordmark />
          <Text
            style={{
              fontFamily: fonts.bodyBold,
              fontSize: 18,
              color: colors.tinta,
              textAlign: "center",
              marginTop: 4,
              maxWidth: 280,
            }}
          >
            Desafios, doses e verdades pra roda de amigos.
          </Text>
        </View>

        {isAdultConfirmed ? (
          <View style={{ gap: 12 }}>
            <CardFan />
            <Button label="Jogar" size="lg" raised onPress={() => router.push("/baralhos")} testID="jogar" />
            <Button label="Mandar ideia de desafio" variant="contorno" onPress={() => Linking.openURL(IDEA_FORM_URL)} />
          </View>
        ) : (
          <AgeGate onConfirm={confirmAdult} />
        )}

        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 16, marginTop: 14, marginBottom: 10 }}>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.tintaSuave }}>Versão beta {version}</Text>
          {isAdultConfirmed ? (
            <Pressable
              onPress={() => setSettings({ ...settings, music: !settings.music })}
              hitSlop={10}
              accessibilityRole="switch"
              accessibilityState={{ checked: settings.music }}
              accessibilityLabel="Música de fundo"
            >
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.tinta, textDecorationLine: "underline" }}>
                {settings.music ? "Desligar música" : "Ligar música"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </ScreenView>
  );
}
