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
  withDelay,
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

const JUMP_HEIGHT = 26;
const REST_MS = 1300;
const UP_MS = 260;
const DOWN_MS = 280;
const SQUASH_MS = 90;
const SETTLE_MS = 170;

/**
 * O "Vira!" pulando: sobe, cai, amassa um pouquinho ao tocar a mesa e descansa.
 * A sombra embaixo encolhe quando ele está no alto.
 */
function BouncingWordmark() {
  const reduceMotion = useReducedMotion();
  const lift = useSharedValue(0); // 0 = na mesa, 1 = no alto
  const squash = useSharedValue(0); // 0 = normal, 1 = amassado

  useEffect(() => {
    if (reduceMotion) return;
    lift.set(
      withRepeat(
        withSequence(
          withDelay(REST_MS, withTiming(1, { duration: UP_MS, easing: Easing.out(Easing.quad) })),
          withTiming(0, { duration: DOWN_MS, easing: Easing.in(Easing.quad) }),
          withTiming(0, { duration: SQUASH_MS + SETTLE_MS })
        ),
        -1
      )
    );
    squash.set(
      withRepeat(
        withSequence(
          withDelay(REST_MS + UP_MS + DOWN_MS, withTiming(1, { duration: SQUASH_MS, easing: Easing.out(Easing.quad) })),
          withTiming(0, { duration: SETTLE_MS, easing: Easing.out(Easing.back(2)) })
        ),
        -1
      )
    );
  }, [lift, squash, reduceMotion]);

  const markStyle = useAnimatedStyle(() => ({
    transformOrigin: "bottom",
    transform: [
      { translateY: -lift.get() * JUMP_HEIGHT },
      { scaleY: interpolate(squash.get(), [0, 1], [1, 0.88]) },
      { scaleX: interpolate(squash.get(), [0, 1], [1, 1.07]) },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(lift.get(), [0, 1], [0.18, 0.07]),
    transform: [{ scaleX: interpolate(lift.get(), [0, 1], [1, 0.7]) }],
  }));

  return (
    <View style={{ alignItems: "center", paddingTop: JUMP_HEIGHT }} accessible accessibilityRole="header" accessibilityLabel="Vira!">
      <Animated.View style={markStyle}>
        <Image source={require("./assets/images/vira/wordmark.png")} style={{ width: 300, height: 120 }} resizeMode="contain" />
      </Animated.View>
      <Animated.View
        style={[{ width: 220, height: 14, borderRadius: 7, backgroundColor: colors.tinta, marginTop: 2 }, shadowStyle]}
      />
    </View>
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
          <BouncingWordmark />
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
