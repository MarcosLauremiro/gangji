/**
 * Traduções do conteúdo (inglês e espanhol).
 *   content/i18n/<idioma>/decks.json → { "<id do baralho>": { name, description, notice } }
 *   content/i18n/<idioma>/cards.csv  → colunas codigo, titulo, texto
 * O português continua sendo a planilha principal: a tradução é ligada pelo
 * código da carta. Carta sem tradução aparece em português.
 */
import { parse } from "csv-parse/sync";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { EXTRA_LANGS, type CardTexts, type ContentI18n, type DeckTexts } from "../src/db/schema";

const deckTexts = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  notice: z.string().trim().min(1).nullable(),
});
const cardTexts = z.object({
  codigo: z.string().trim().min(1),
  titulo: z.string().trim().min(1).max(60),
  texto: z.string().trim().min(1).max(280),
});

export type Translations = {
  decks: Map<string, ContentI18n<DeckTexts>>;
  cards: Map<string, ContentI18n<CardTexts>>;
  errors: string[];
};

export function loadTranslations(contentDir: string, known: { deckIds: Set<string>; cardCodes: Set<string> }): Translations {
  const decks = new Map<string, ContentI18n<DeckTexts>>();
  const cards = new Map<string, ContentI18n<CardTexts>>();
  const errors: string[] = [];

  for (const lang of EXTRA_LANGS) {
    const dir = path.join(contentDir, "i18n", lang);
    const decksFile = path.join(dir, "decks.json");
    if (existsSync(decksFile)) {
      const raw = JSON.parse(readFileSync(decksFile, "utf8")) as Record<string, unknown>;
      for (const [id, value] of Object.entries(raw)) {
        if (!known.deckIds.has(id)) errors.push(`${lang}/decks.json: baralho "${id}" não existe em decks.json`);
        const parsed = deckTexts.safeParse(value);
        if (!parsed.success) {
          errors.push(`${lang}/decks.json (${id}): ${parsed.error.issues[0].path.join(".")} — ${parsed.error.issues[0].message}`);
          continue;
        }
        decks.set(id, { ...decks.get(id), [lang]: parsed.data });
      }
    }
    const cardsFile = path.join(dir, "cards.csv");
    if (existsSync(cardsFile)) {
      const rows = parse(readFileSync(cardsFile, "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[];
      const seen = new Set<string>();
      rows.forEach((r, i) => {
        const parsed = cardTexts.safeParse(r);
        if (!parsed.success) {
          errors.push(`${lang}/cards.csv linha ${i + 2} (${r.codigo || "sem código"}): ${parsed.error.issues[0].path.join(".")} — ${parsed.error.issues[0].message}`);
          return;
        }
        const { codigo, titulo, texto } = parsed.data;
        if (!known.cardCodes.has(codigo)) errors.push(`${lang}/cards.csv linha ${i + 2}: código "${codigo}" não existe na planilha`);
        if (seen.has(codigo)) errors.push(`${lang}/cards.csv linha ${i + 2}: código "${codigo}" repetido`);
        seen.add(codigo);
        cards.set(codigo, { ...cards.get(codigo), [lang]: { title: titulo, text: texto } });
      });
    }
  }
  return { decks, cards, errors };
}
