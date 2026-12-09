import type { TextProps } from "react-native";

/**
 * Texto de uma linha dentro de pílulas e botões de altura fixa.
 * Se não couber (nome comprido, letra grande nos ajustes do celular),
 * diminui a fonte em vez de quebrar a linha ou vazar do botão.
 */
export const FIT_ONE: Pick<TextProps, "numberOfLines" | "adjustsFontSizeToFit" | "minimumFontScale" | "maxFontSizeMultiplier"> = {
  numberOfLines: 1,
  adjustsFontSizeToFit: true,
  minimumFontScale: 0.6,
  maxFontSizeMultiplier: 1.3,
};

/** Rótulos curtos (etiquetas, índices da carta): acompanham a letra do celular só até um limite */
export const CAPPED: Pick<TextProps, "maxFontSizeMultiplier"> = { maxFontSizeMultiplier: 1.3 };
