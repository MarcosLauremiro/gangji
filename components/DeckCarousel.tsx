import { ReactNode, useState } from "react";
import { AccessibilityActionEvent, LayoutChangeEvent, Pressable, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useT } from "../context/LanguageContext";
import { colors } from "../theme";

/** Quanto das cartas vizinhas aparece nas laterais */
const PEEK = 30;
const GAP = 14;
const SPRING = { damping: 20, stiffness: 190, mass: 0.9 };

type DeckCarouselProps<T> = {
  items: T[];
  keyOf: (item: T) => string;
  /** Desenha a carta. `active` diz se ela é a do meio. */
  renderItem: (item: T, active: boolean) => ReactNode;
  /** Toque na carta do meio */
  onPressItem: (item: T) => void;
  /** Nome falado pelo leitor de tela */
  labelOf: (item: T) => string;
};

/** Posição relativa de uma carta, dando a volta: o último fica colado no primeiro. */
function wrap(x: number, n: number) {
  "worklet";
  return ((((x + n / 2) % n) + n) % n) - n / 2;
}

function Slide({
  index,
  count,
  offset,
  step,
  width,
  children,
  onPress,
  label,
}: {
  index: number;
  count: number;
  offset: SharedValue<number>;
  step: number;
  width: number;
  children: ReactNode;
  onPress: () => void;
  label: string;
}) {
  const style = useAnimatedStyle(() => {
    const r = wrap(index - offset.get(), count);
    const d = Math.abs(r);
    return {
      opacity: d > 1.6 ? 0 : 1,
      zIndex: Math.round(100 - d * 10),
      transform: [
        { translateX: r * step },
        { translateY: interpolate(d, [0, 1], [0, 18], "clamp") },
        { rotate: `${interpolate(r, [-1, 0, 1], [-5, 0, 5], "clamp")}deg` },
        { scale: interpolate(d, [0, 1], [1, 0.88], "clamp") },
      ],
    };
  });

  return (
    <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, width, left: PEEK + GAP }, style]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => ({ flex: 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Carrossel infinito de baralhos: um de cada vez, arrastando pro lado.
 * Depois do último vem o primeiro de novo, nos dois sentidos.
 */
export function DeckCarousel<T>({ items, keyOf, renderItem, onPressItem, labelOf }: DeckCarouselProps<T>) {
  const reduceMotion = useReducedMotion();
  const t = useT();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [active, setActive] = useState(0);
  const offset = useSharedValue(0);
  const start = useSharedValue(0);
  /** Este toque virou arraste: ao soltar, não abre a carta */
  const moved = useSharedValue(false);

  const count = items.length;
  const width = Math.max(0, box.width - 2 * (PEEK + GAP));
  const step = width + GAP;

  // Atualiza os pontinhos quando a carta do meio muda
  useAnimatedReaction(
    () => (count ? ((Math.round(offset.get()) % count) + count) % count : 0),
    (now, before) => {
      if (now !== before) scheduleOnRN(setActive, now);
    },
    [count]
  );

  const goTo = (target: number) => {
    offset.set(reduceMotion ? withTiming(target, { duration: 160 }) : withSpring(target, SPRING));
  };

  /** Anda `delta` cartas pelo caminho mais curto */
  const move = (delta: number) => goTo(Math.round(offset.get()) + delta);

  const pan = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-14, 14],
    onBegin: () => {
      moved.set(false);
    },
    onActivate: () => {
      moved.set(true);
      start.set(offset.get());
    },
    onUpdate: (e) => {
      if (!step) return;
      offset.set(start.get() - e.translationX / step);
    },
    onDeactivate: (e) => {
      if (!step) return;
      const base = Math.round(start.get());
      let target = base;
      if (e.translationX < -step * 0.18 || e.velocityX < -450) target = base + 1;
      else if (e.translationX > step * 0.18 || e.velocityX > 450) target = base - 1;
      offset.set(reduceMotion ? withTiming(target, { duration: 160 }) : withSpring(target, { ...SPRING, velocity: -e.velocityX / step }));
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e.nativeEvent.layout;
    if (w !== box.width || h !== box.height) setBox({ width: w, height: h });
  };

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === "increment") move(1);
    if (e.nativeEvent.actionName === "decrement") move(-1);
  };

  return (
    <View style={{ flex: 1 }}>
      <GestureDetector gesture={pan}>
        <View
          style={{ flex: 1 }}
          onLayout={onLayout}
          accessible={false}
        >
          {width > 0 &&
            items.map((item, i) => (
              <Slide
                key={keyOf(item)}
                index={i}
                count={count}
                offset={offset}
                step={step}
                width={width}
                label={labelOf(item)}
                onPress={() => {
                  if (moved.get()) return;
                  const delta = Math.round(wrap(i - active, count));
                  if (delta === 0) onPressItem(item);
                  else move(delta);
                }}
              >
                {renderItem(item, i === active)}
              </Slide>
            ))}
        </View>
      </GestureDetector>

      <View
        style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 7, paddingTop: 16 }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${t("carrossel.posicao", { n: active + 1, total: count })}${items[active] ? `: ${labelOf(items[active])}` : ""}`}
        accessibilityHint={t("carrossel.dica")}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={onAccessibilityAction}
      >
        {items.map((item, i) => (
          <View
            key={keyOf(item)}
            style={{
              width: i === active ? 22 : 8,
              height: 8,
              borderRadius: 999,
              backgroundColor: i === active ? colors.preto : "rgba(17,17,17,0.25)",
            }}
          />
        ))}
      </View>
    </View>
  );
}
