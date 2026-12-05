import { forwardRef, useEffect, useImperativeHandle } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { GameCard } from "../lib/types";
import { colors, fonts } from "../theme";
import { CardFace } from "./PlayingCard";
import { useT } from "../context/LanguageContext";

/** Distância ou velocidade que conta como "jogar a carta pro lado" */
const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 800;
const FLY_OUT_MS = 280;
const ENTER_MS = 240;

export type SwipeCardHandle = {
  /** Joga a carta pro lado pelos botões: direita = cumpriu, esquerda = passou */
  fling: (completed: boolean) => void;
};

type SwipeCardProps = {
  card: GameCard;
  doses: number | null;
  accent: string;
  reduceMotion: boolean;
  /** Chamado assim que a carta começa a sair (som e vibração) */
  onFlingStart: () => void;
  /** Chamado quando a carta terminou de sair da tela */
  onDecided: (completed: boolean) => void;
};

function Stamp({ label, side, bg, ink }: { label: string; side: "left" | "right"; bg: string; ink: string }) {
  return (
    <View
      style={{
        position: "absolute",
        top: 70,
        [side]: 22,
        transform: [{ rotate: side === "left" ? "-10deg" : "10deg" }],
        backgroundColor: bg,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 6,
      }}
    >
      <Text style={{ fontFamily: fonts.display, fontSize: 24, color: ink }}>{label}</Text>
    </View>
  );
}

/**
 * Carta da vez. Arraste pra direita se cumpriu, pra esquerda se passou.
 * Ao entrar, ela sobe do monte; ao sair, voa pro lado girando.
 */
export const SwipeCard = forwardRef<SwipeCardHandle, SwipeCardProps>(function SwipeCard(
  { card, doses, accent, reduceMotion, onFlingStart, onDecided },
  ref
) {
  const { width } = useWindowDimensions();
  const t = useT();
  const offscreen = width * 1.3;

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const fading = useSharedValue(1);
  const locked = useSharedValue(false);

  // Sobe do monte quando a carta aparece
  useEffect(() => {
    if (!reduceMotion) enter.set(withTiming(1, { duration: ENTER_MS, easing: Easing.out(Easing.cubic) }));
  }, [enter, reduceMotion]);

  /** Anima a saída da carta. Roda na thread de UI ou na de JS. */
  const animateOut = (completed: boolean, velocityX: number) => {
    "worklet";
    if (reduceMotion) {
      fading.set(withTiming(0, { duration: 120 }, (done) => {
        if (done) scheduleOnRN(onDecided, completed);
      }));
      return;
    }
    const target = completed ? offscreen : -offscreen;
    // Quanto mais rápido o dedo, mais curta a viagem
    const speed = Math.max(Math.abs(velocityX), 1200);
    const duration = Math.min(FLY_OUT_MS, (Math.abs(target - tx.get()) / speed) * 1000);
    ty.set(withTiming(ty.get() + 40, { duration }));
    tx.set(withTiming(target, { duration, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(onDecided, completed);
    }));
  };

  useImperativeHandle(ref, () => ({
    fling: (completed: boolean) => {
      if (locked.get()) return;
      locked.set(true);
      onFlingStart();
      animateOut(completed, 0);
    },
  }));

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    onUpdate: (e) => {
      if (locked.get()) return;
      tx.set(e.translationX);
      ty.set(e.translationY * 0.25);
    },
    onDeactivate: (e) => {
      if (locked.get()) return;
      const decided = Math.abs(e.translationX) > SWIPE_DISTANCE || Math.abs(e.velocityX) > SWIPE_VELOCITY;
      if (decided) {
        locked.set(true);
        scheduleOnRN(onFlingStart);
        animateOut(e.translationX > 0, e.velocityX);
      } else {
        tx.set(withSpring(0, { damping: 18, stiffness: 220 }));
        ty.set(withSpring(0, { damping: 18, stiffness: 220 }));
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    opacity: fading.get(),
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() + interpolate(enter.get(), [0, 1], [18, 0]) },
      { rotate: `${interpolate(tx.get(), [-width, 0, width], [-18, 0, 18])}deg` },
      { scale: interpolate(enter.get(), [0, 1], [0.94, 1]) },
    ],
  }));

  const doneStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.get(), [20, SWIPE_DISTANCE], [0, 1], "clamp"),
  }));
  const passStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(tx.get(), [-SWIPE_DISTANCE, -20], [1, 0], "clamp"),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flex: 1 }, cardStyle]}>
        <CardFace title={card.title} text={card.text} points={card.points} doses={doses} accent={accent} credit={card.credit ?? null} />
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, doneStampStyle]}>
          <Stamp label={t("jogo.cumpriu")} side="left" bg={colors.mesa} ink={colors.tinta} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }, passStampStyle]}>
          <Stamp label={t("jogo.passou")} side="right" bg={colors.tinta} ink={colors.louca} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
});
