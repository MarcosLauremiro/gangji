/**
 * Gera o conteúdo que vai embutido no app (data/bundled-content.json):
 * o catálogo completo + as cartas de TODOS os baralhos.
 * As dos grátis vão abertas. As dos pagos vão cifradas (ChaCha20-Poly1305),
 * uma por baralho, e o app só abre depois que o RevenueCat confirma a compra.
 * A chave fica em EXPO_PUBLIC_CONTENT_KEY (arquivo .env.local na raiz do app,
 * fora do git, e nas variáveis do EAS). Sem ela o script para.
 *   npm run content:bundle
 */
import { createCipheriv, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { cardRow, deckEntry } from "./content-format";
import { loadTranslations } from "./translations";

const here = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(here, "../content");
const deckList = z.array(deckEntry).parse(JSON.parse(readFileSync(path.join(contentDir, "decks.json"), "utf8")));
const rows = (parse(readFileSync(path.join(contentDir, "cards.csv"), "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[])
  .map((r) => cardRow.parse(r))
  .filter((r) => r.status === "aprovada");

const allCodes = (parse(readFileSync(path.join(contentDir, "cards.csv"), "utf8"), { columns: true, skip_empty_lines: true, bom: true }) as Record<string, string>[]).map((r) => r.codigo?.trim());
const tr = loadTranslations(contentDir, { deckIds: new Set(deckList.map((d) => d.id)), cardCodes: new Set(allCodes) });
if (tr.errors.length) {
  console.error(`Encontrei ${tr.errors.length} problema(s) nas traduções:`);
  for (const e of tr.errors.slice(0, 50)) console.error(" - " + e);
  process.exit(1);
}

/** Chave de 32 bytes em hex: variável de ambiente ou .env.local da raiz do app */
function contentKey(): Buffer {
  let hex = process.env.EXPO_PUBLIC_CONTENT_KEY ?? "";
  const envFile = path.join(here, "../../.env.local");
  if (!hex && existsSync(envFile)) {
    hex = readFileSync(envFile, "utf8").match(/^EXPO_PUBLIC_CONTENT_KEY=([0-9a-f]+)\s*$/m)?.[1] ?? "";
  }
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    console.error("Falta EXPO_PUBLIC_CONTENT_KEY (64 caracteres hex) no .env.local da raiz do app.");
    process.exit(1);
  }
  return Buffer.from(hex, "hex");
}

/** Cifra as cartas de um baralho pago; o id do baralho entra como dado autenticado */
function seal(key: Buffer, deckId: string, cards: unknown[]) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("chacha20-poly1305", key, nonce, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(deckId, "utf8"), { plaintextLength: 0 });
  const body = Buffer.concat([cipher.update(JSON.stringify(cards), "utf8"), cipher.final(), cipher.getAuthTag()]);
  return { n: nonce.toString("base64"), d: body.toString("base64") };
}

const visible = deckList.filter((d) => d.status !== "rascunho").sort((a, b) => a.sortOrder - b.sortOrder);
const freeIds = new Set(visible.filter((d) => d.isFree && d.status === "publicado").map((d) => d.id));
const paidIds = visible.filter((d) => !freeIds.has(d.id) && d.status === "publicado" && d.storeProductId).map((d) => d.id);
const key = contentKey();

function cardsOf(id: string) {
  return rows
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
      i18n: tr.cards.get(r.codigo) ?? null,
    }));
}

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
    i18n: tr.decks.get(d.id) ?? null,
    cardCount: rows.filter((r) => r.baralho === d.id).length,
    unlocked: freeIds.has(d.id),
    updatedAt: generatedAt,
  })),
  cards: Object.fromEntries([...freeIds].map((id) => [id, cardsOf(id)])),
  locked: Object.fromEntries(paidIds.map((id) => [id, seal(key, id, cardsOf(id))])),
};

writeFileSync(path.join(here, "../../data/bundled-content.json"), JSON.stringify(bundle, null, 1) + "\n");
console.log(`Conteúdo embutido no app: ${bundle.decks.length} baralhos no catálogo, cartas de ${freeIds.size} baralhos grátis e ${paidIds.length} pagos (cifrados).`);
console.log(`Traduções: ${tr.decks.size} baralhos e ${tr.cards.size} cartas com outro idioma.`);
