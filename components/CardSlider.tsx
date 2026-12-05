import { useEffect, useState } from "react";
import { LayoutChangeEvent, Text, View } from "react-native";
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { colors, fonts } from "../theme";
import { CardBack } from "./PlayingCard";
import { useT } from "../context/LanguageContext";

const THUMB_W = 34;
const THUMB_H = 48;
const TRACK_H = 10;
const SPRING = { damping: 18, stiffness: 240 };

type CardSliderProps = {
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  /** Cor do verso da cartinha que serve de puxador */
  accent: string;
};

/**
 * Barra pra escolher quantas cartas. O puxador é uma cartinha do baralho:
 * arraste, ou toque em qualquer ponto da barra pra pular direto.
 */
export function CardSlider({ min, max, value, onChange, accent }: CardSliderProps) {
  const t = useT();
  const [width, setWidth] = useState(0);
  const range = Math.max(1, max - min);

  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const last = useSharedValue(value);
  const active = useSharedValue(0);

  // Posiciona a carta quando o valor muda por fora (ou a barra muda de tamanho)
  useEffect(() => {
    if (width > 0) {
      x.set(withSpring(((value - min) / range) * width, SPRING));
      last.set(value);
    }
  }, [value, min, range, width, x, last]);

  const valueAt = (px: number) => {
    "worklet";
    const clamped = Math.min(Math.max(px, 0), width);
    return Math.round(min + (clamped / width) * range);
  };

  const emit = (v: number) => {
    "worklet";
    if (v !== last.get()) {
      last.set(v);
      scheduleOnRN(onChange, v);
    }
  };

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-14, 14],
    onActivate: () => {
      start.set(x.get());
      active.set(withTiming(1, { duration: 120 }));
    },
    onUpdate: (e) => {
      const px = Math.min(Math.max(start.get() + e.translationX, 0), width);
      x.set(px);
      emit(valueAt(px));
    },
    onFinalize: () => {
      active.set(withTiming(0, { duration: 160 }));
      if (width <= 0) return;
      // Solta: encaixa a carta no número escolhido
      x.set(withSpring(((last.get() - min) / range) * width, SPRING));
    },
  });

  // Toque sem arrastar: a carta pula pro ponto tocado
  const tap = useTapGesture({
    onDeactivate: (e) => {
      if (e.canceled || width <= 0) return;
      const v = valueAt(e.x - THUMB_W / 2);
      emit(v);
      x.set(withSpring(((v - min) / range) * width, SPRING));
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: -active.get() * 6 },
      { rotate: `${-6 + active.get() * 10}deg` },
      { scale: 1 + active.get() * 0.12 },
    ],
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: x.get() + THUMB_W / 2 }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.max(0, e.nativeEvent.layout.width - THUMB_W));

  const step = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));

  return (
    <View>
      <GestureDetector gesture={gesture}>
        <View
          onLayout={onLayout}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("partida.quantas")}
          accessibilityValue={{ min, max, now: value, text: `${value} cartas` }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
          style={{ height: THUMB_H + 16, justifyContent: "center" }}
        >
          {/* Trilho */}
          <View
            style={{
              position: "absolute",
              left: THUMB_W / 2,
              right: THUMB_W / 2,
              height: TRACK_H,
              borderRadius: TRACK_H / 2,
              backgroundColor: "rgba(26,20,16,0.14)",
            }}
          />
          {/* Parte preenchida */}
          <Animated.View
            style={[
              { position: "absolute", left: 0, height: TRACK_H, borderRadius: TRACK_H / 2, backgroundColor: colors.tinta },
              fillStyle,
            ]}
          />
          {/* Cartinha puxadora */}
          <Animated.View style={[{ position: "absolute", left: 0, width: THUMB_W, height: THUMB_H }, thumbStyle]}>
            <CardBack color={accent} tiny />
          </Animated.View>
        </View>
      </GestureDetector>

      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2 }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.tintaSuave }}>{t("partida.minimo", { n: min })}</Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.tintaSuave }}>{t("partida.baralhoTodo", { n: max })}</Text>
      </View>
    </View>
  );
}
