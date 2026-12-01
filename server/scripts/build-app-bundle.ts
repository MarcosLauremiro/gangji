/**
 * Gera o conteúdo que vai embutido no app (data/bundled-content.json):
 * o catálogo completo + as cartas dos baralhos GRÁTIS.
 * Assim o app funciona offline desde a primeira abertura, sem entregar
 * de graça as cartas dos baralhos pagos.  npm run content:bundle
 */
import { parse } from "csv-parse/sync";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { cardRow, deckEntry } from "./content-format";

const here = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(here, "../content");
const deckList = z.array(deckEntry).parse(JSON.parse(readFileSync(path.join(contentDir, "decks.json"), "utf8")));
const rows = (parse(readFileSync(path.join(contentDir, "cards.csv"), "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[])
  .map((r) => cardRow.parse(r))
  .filter((r) => r.status === "aprovada");

const visible = deckList.filter((d) => d.status !== "rascunho").sort((a, b) => a.sortOrder - b.sortOrder);
const freeIds = new Set(visible.filter((d) => d.isFree && d.status === "publicado").map((d) => d.id));
const generatedAt = new Date().toISOString();

const bundle = {
  generatedAt,
  decks: visible.map((d) => ({
    id: d.id,
    name: d.name,
    description: d.description,
    color: d.color,
    audience: d.audience,
    intensity: d.intensity,
    status: d.status,
    notice: d.notice,
    isFree: d.isFree,
    priceCents: d.priceCents,
    storeProductId: d.storeProductId,
    cardCount: rows.filter((r) => r.baralho === d.id).length,
    unlocked: freeIds.has(d.id),
    updatedAt: generatedAt,
  })),
  cards: Object.fromEntries(
    [...freeIds].map((id) => [
      id,
      rows
        .filter((r) => r.baralho === id)
        .sort((a, b) => a.codigo.localeCompare(b.codigo))
        .map((r) => ({
          id: r.codigo,
          code: r.codigo,
          title: r.titulo,
          text: r.texto,
          kind: r.tipo,
          intensity: r.intensidade,
          points: r.pontos,
          doses: r.doses,
          credit: r.credito,
        })),
    ])
  ),
};

writeFileSync(path.join(here, "../../data/bundled-content.json"), JSON.stringify(bundle, null, 1) + "\n");
console.log(`Conteúdo embutido no app: ${bundle.decks.length} baralhos no catálogo, cartas de ${freeIds.size} baralhos grátis.`);
