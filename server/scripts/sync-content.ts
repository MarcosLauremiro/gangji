/**
 * Sobe o conteúdo pro banco.
 *   content/decks.json → tabela decks
 *   content/cards.csv  → tabela cards (ou outro CSV: npm run content:sync -- planilha.csv)
 *
 * Atualiza pelo "codigo" da carta: cria as novas, altera as existentes.
 * Cartas que sumiram da planilha NÃO são apagadas; elas viram "rascunho"
 * e saem do app (assim nada se perde por engano).
 * Valida tudo antes de gravar: se uma linha tiver erro, nada é gravado.
 */
import { parse } from "csv-parse/sync";
import { inArray, notInArray, sql } from "drizzle-orm";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { client, db, runMigrations } from "../src/db";
import { cards, decks } from "../src/db/schema";
import { CARD_COLUMNS, cardRow, deckEntry } from "./content-format";
import { loadTranslations } from "./translations";

const here = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(here, "../content");
const csvPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(contentDir, "cards.csv");

const deckList = z.array(deckEntry).parse(JSON.parse(readFileSync(path.join(contentDir, "decks.json"), "utf8")));
const deckIds = new Set(deckList.map((d) => d.id));

const raw: Record<string, string>[] = parse(readFileSync(csvPath, "utf8"), {
  columns: true,
  skip_empty_lines: true,
  trim: true,
  bom: true,
});

const missing = CARD_COLUMNS.filter((col) => raw.length && !(col in raw[0]));
if (missing.length) {
  console.error(`A planilha não tem as colunas: ${missing.join(", ")}`);
  process.exit(1);
}

const errors: string[] = [];
const seen = new Set<string>();
const rows = raw.flatMap((r, i) => {
  const line = i + 2; // +1 do cabeçalho, +1 porque planilha começa em 1
  const parsed = cardRow.safeParse(r);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    errors.push(`linha ${line} (${r.codigo || "sem código"}): ${issue.path.join(".")} — ${issue.message}`);
    return [];
  }
  if (!deckIds.has(parsed.data.baralho)) errors.push(`linha ${line}: baralho "${parsed.data.baralho}" não existe em decks.json`);
  if (seen.has(parsed.data.codigo)) errors.push(`linha ${line}: código "${parsed.data.codigo}" repetido`);
  seen.add(parsed.data.codigo);
  return [parsed.data];
});

const tr = loadTranslations(contentDir, { deckIds, cardCodes: seen });
errors.push(...tr.errors);

if (errors.length) {
  console.error(`Encontrei ${errors.length} problema(s); nada foi gravado:`);
  for (const e of errors.slice(0, 50)) console.error(" - " + e);
  process.exit(1);
}

await runMigrations();

await db.transaction(async (tx) => {
  for (const d of deckList) {
    const values = { ...d, i18n: tr.decks.get(d.id) ?? null, updatedAt: new Date() };
    await tx.insert(decks).values(values).onConflictDoUpdate({ target: decks.id, set: values });
  }

  const chunk = 500;
  for (let i = 0; i < rows.length; i += chunk) {
    const values = rows.slice(i, i + chunk).map((r) => ({
      code: r.codigo,
      deckId: r.baralho,
      title: r.titulo,
      text: r.texto,
      kind: r.tipo,
      intensity: r.intensidade,
      points: r.pontos,
      doses: r.doses,
      status: r.status,
      credit: r.credito,
      i18n: tr.cards.get(r.codigo) ?? null,
      updatedAt: new Date(),
    }));
    await tx
      .insert(cards)
      .values(values)
      .onConflictDoUpdate({
        target: cards.code,
        set: {
          deckId: sql`excluded.deck_id`,
          title: sql`excluded.title`,
          text: sql`excluded.text`,
          kind: sql`excluded.kind`,
          intensity: sql`excluded.intensity`,
          points: sql`excluded.points`,
          doses: sql`excluded.doses`,
          status: sql`excluded.status`,
          credit: sql`excluded.credit`,
          i18n: sql`excluded.i18n`,
          updatedAt: sql`excluded.updated_at`,
        },
      });
  }

  // Cartas que não estão mais na planilha saem do app (viram rascunho)
  const codes = rows.map((r) => r.codigo);
  if (codes.length) await tx.update(cards).set({ status: "rascunho" }).where(notInArray(cards.code, codes));

  // Baralhos com carta alterada contam como atualizados (o app baixa de novo)
  const touched = [...new Set(rows.map((r) => r.baralho))];
  if (touched.length) await tx.update(decks).set({ updatedAt: new Date() }).where(inArray(decks.id, touched));
});

const byStatus = rows.reduce<Record<string, number>>((acc, r) => ((acc[r.status] = (acc[r.status] ?? 0) + 1), acc), {});
console.log(`Conteúdo sincronizado: ${deckList.length} baralhos, ${rows.length} cartas.`);
console.log(`  aprovadas: ${byStatus.aprovada ?? 0} · revisadas: ${byStatus.revisada ?? 0} · rascunhos: ${byStatus.rascunho ?? 0}`);
await client.end();
