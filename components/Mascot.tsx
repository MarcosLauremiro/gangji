import { View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SvgText } from "react-native-svg";

export type MascotFace = "feliz" | "pisca" | "uau" | "topa";
export type MascotArms = "cima" | "aceno" | "baixo";

type MascotProps = {
  /** Cor da cartinha */
  color: string;
  face?: MascotFace;
  arms?: MascotArms;
  /** Largura da carta em pixels */
  size?: number;
  /** Inclinação em graus */
  rotate?: number;
};

const INK = "#111111";
const STROKE = 5;

function Eye({ x, y, wink }: { x: number; y: number; wink?: boolean }) {
  if (wink) return <Path d={`M${x - 8} ${y} q8 -8 16 0`} stroke={INK} strokeWidth={STROKE} fill="none" strokeLinecap="round" />;
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={6.5} ry={9} fill={INK} />
      <Circle cx={x + 2} cy={y - 3} r={2.4} fill="#FFFFFF" />
    </G>
  );
}

function Face({ face }: { face: MascotFace }) {
  switch (face) {
    case "pisca":
      return (
        <G>
          <Eye x={36} y={58} wink />
          <Eye x={64} y={58} />
          <Path d="M36 80 q14 12 28 0" stroke={INK} strokeWidth={STROKE} fill="none" strokeLinecap="round" />
          <Path d="M52 84 q6 14 12 2" fill="#E8332A" stroke={INK} strokeWidth={3} />
        </G>
      );
    case "uau":
      return (
        <G>
          <Path d="M28 44 l14 -4 M58 40 l14 4" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <Eye x={36} y={60} />
          <Eye x={64} y={60} />
          <Ellipse cx={50} cy={84} rx={8} ry={10} fill={INK} />
        </G>
      );
    case "topa":
      return (
        <G>
          <Eye x={37} y={58} />
          <Eye x={63} y={58} />
          <Path d="M38 80 q16 8 26 -6" stroke={INK} strokeWidth={STROKE} fill="none" strokeLinecap="round" />
          <Circle cx={26} cy={74} r={6} fill="#FF6FAE" opacity={0.6} />
          <Circle cx={74} cy={74} r={6} fill="#FF6FAE" opacity={0.6} />
        </G>
      );
    default:
      return (
        <G>
          <Eye x={36} y={58} />
          <Eye x={64} y={58} />
          <Path d="M34 78 q16 18 32 0 Z" fill={INK} />
          <Path d="M40 84 q10 8 20 0" fill="#FF6FAE" />
        </G>
      );
  }
}

function Arms({ arms }: { arms: MascotArms }) {
  const line = { stroke: INK, strokeWidth: STROKE, fill: "none", strokeLinecap: "round" as const };
  if (arms === "cima")
    return (
      <G>
        <Path d="M8 70 q-14 -20 -6 -38" {...line} />
        <Circle cx={2} cy={30} r={6} fill={INK} />
        <Path d="M92 70 q14 -20 6 -38" {...line} />
        <Circle cx={98} cy={30} r={6} fill={INK} />
      </G>
    );
  if (arms === "aceno")
    return (
      <G>
        <Path d="M92 74 q18 -10 14 -32" {...line} />
        <Circle cx={106} cy={40} r={6} fill={INK} />
        <Path d="M8 80 q-12 8 -10 22" {...line} />
        <Circle cx={-2} cy={104} r={6} fill={INK} />
      </G>
    );
  return (
    <G>
      <Path d="M8 80 q-12 8 -10 22" {...line} />
      <Circle cx={-2} cy={104} r={6} fill={INK} />
      <Path d="M92 80 q12 8 10 22" {...line} />
      <Circle cx={102} cy={104} r={6} fill={INK} />
    </G>
  );
}

/**
 * Os "Viras": cartinhas de baralho com cara, braços e pernas.
 * Feitos em código (SVG), sem imagem externa.
 */
export function Mascot({ color, face = "feliz", arms = "baixo", size = 80, rotate = 0 }: MascotProps) {
  const width = size * 1.3;
  const height = width * (160 / 130);
  return (
    <View style={{ width, height, transform: [{ rotate: `${rotate}deg` }] }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox="-15 -5 130 160">
        <Path d="M36 136 v12 M64 136 v12" stroke={INK} strokeWidth={STROKE} strokeLinecap="round" />
        <Path d="M28 149 h12 M58 149 h12" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        <Arms arms={arms} />
        <Rect x={6} y={4} width={88} height={132} rx={18} fill={color} stroke={INK} strokeWidth={STROKE} />
        <SvgText x={16} y={30} fontSize={20} fontWeight="800" fill={INK}>
          V
        </SvgText>
        <Face face={face} />
      </Svg>
    </View>
  );
}
