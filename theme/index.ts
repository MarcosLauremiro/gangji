/**
 * Tema "Cor sólida": cada tela tem uma cor viva, botões e barra em preto,
 * títulos em Baloo 2. Aprovado a partir da prancha de proposta.
 */
export const palette = {
  lima: "#9BEA3B",
  amarelo: "#FFD60A",
  rosa: "#FF6FAE",
  roxo: "#7B4DFF",
  azul: "#3B7BFF",
  laranja: "#FF7A1A",
  vermelho: "#E8332A",
  preto: "#111111",
  branco: "#FFFFFF",
} as const;

export const colors = {
  ...palette,
  /** Texto secundário sobre fundos claros */
  pretoSuave: "rgba(17,17,17,0.62)",
  /** Linhas e campos sobre fundos coloridos */
  vidro: "rgba(255,255,255,0.22)",
  sombra: "rgba(17,17,17,0.18)",
  // Nomes antigos, mantidos pra não quebrar telas que ainda os usam
  mesa: palette.amarelo,
  lata: palette.vermelho,
  tinta: palette.preto,
  tintaSuave: "rgba(17,17,17,0.62)",
  louca: palette.branco,
  azulejo: palette.azul,
} as const;

export const fonts = {
  /**
   * Títulos: Baloo 2 ExtraBold com as métricas verticais ajustadas (app/assets/fonts).
   * A original declara 1,6× de altura e o iPhone cortava acentos e o topo das letras.
   * Use lineHeight de pelo menos 1,15× o fontSize.
   */
  display: "ViraDisplay",
  body: "Figtree_500Medium",
  bodyBold: "Figtree_700Bold",
  bodyBlack: "Figtree_800ExtraBold",
} as const;

/** Cores das fichas dos jogadores, todas distintas */
export const CHIP_COLORS = [
  palette.amarelo,
  palette.rosa,
  palette.lima,
  palette.laranja,
  palette.azul,
  palette.roxo,
  palette.vermelho,
  "#2BD9C5",
  palette.branco,
  palette.preto,
] as const;

/** Cor de texto legível sobre uma ficha */
export function chipInk(color: string): string {
  const dark = [palette.azul, palette.roxo, palette.vermelho, palette.preto];
  return dark.includes(color as never) ? palette.branco : palette.preto;
}

/** Texto legível sobre um fundo de cor sólida */
export function inkOn(background: string): string {
  const light = [palette.lima, palette.amarelo, palette.rosa, palette.laranja, palette.branco, "#2BD9C5"];
  return light.includes(background.toUpperCase() as never) || light.includes(background as never) ? palette.preto : palette.branco;
}
