/**
 * Tema "Mesa de bar": as cores da mesa de lata, do azulejo e da garrafa.
 * Os mesmos valores estão no tailwind.config.js para uso com className.
 */
export const colors = {
  mesa: "#F4B400", // amarelo da mesa de lata
  mesaEscura: "#D99E00",
  lata: "#D7261E", // vermelho da lata / do logo
  azulejo: "#1D4E9E",
  garrafa: "#17402E", // verde-garrafa, fundo do jogo
  garrafaClara: "#22573F",
  feltro: "#132A21", // fundo do jogo: verde-garrafa escurecido, mais calmo
  feltroClaro: "#1D3A2E",
  louca: "#FBFAF7", // branco-louça das cartas
  tinta: "#1A1410", // texto
  tintaSuave: "#5C4F44",
} as const;

export const fonts = {
  slab: "AlfaSlabOne_400Regular",
  body: "Figtree_500Medium",
  bodyBold: "Figtree_700Bold",
  bodyBlack: "Figtree_800ExtraBold",
} as const;

/** Cores das fichas dos jogadores — todas distintas e legíveis sobre o verde e o amarelo */
export const CHIP_COLORS = [
  "#D7261E",
  "#1D4E9E",
  "#F4B400",
  "#FBFAF7",
  "#2E9E5B",
  "#E0662B",
  "#7B3FA0",
  "#E25D9A",
  "#2BA6B5",
  "#1A1410",
] as const;

/** Cor de texto legível sobre uma ficha */
export function chipInk(color: string): string {
  const light = ["#F4B400", "#FBFAF7", "#2BA6B5", "#E25D9A", "#E0662B", "#2E9E5B"];
  return light.includes(color) ? colors.tinta : colors.louca;
}
