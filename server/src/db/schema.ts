import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** Idiomas além do português (o texto principal de cada coluna) */
export const EXTRA_LANGS = ["en", "es"] as const;
export type ExtraLang = (typeof EXTRA_LANGS)[number];
export type ContentI18n<T> = Partial<Record<ExtraLang, T>>;
export type DeckTexts = { name: string; description: string; notice: string | null };
export type CardTexts = { title: string; text: string };

/**
 * Pessoas que usam o app. Toda instalação ganha uma conta anônima na primeira
 * abertura; depois a pessoa pode ligar a conta ao Google ou à Apple
 * (provider + provider_id) pra não perder nada ao trocar de celular.
 */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider", { enum: ["anon", "google", "apple"] }).notNull().default("anon"),
    providerId: text("provider_id"),
    email: text("email"),
    displayName: text("display_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_provider_id_idx").on(t.provider, t.providerId)]
);

/** Baralhos oficiais. O conteúdo vem da planilha (content/decks.json). */
export const decks = pgTable("decks", {
  id: text("id").primaryKey(), // slug estável, ex.: "basico"
  name: text("name").notNull(),
  description: text("description").notNull(),
  color: text("color").notNull(),
  audience: text("audience", { enum: ["todos", "amigos", "casal", "quebra-gelo", "encontro"] })
    .notNull()
    .default("todos"),
  intensity: text("intensity", { enum: ["leve", "media", "quente"] }).notNull().default("leve"),
  /** Grátis pra todo mundo (o lançamento terá 2) */
  isFree: boolean("is_free").notNull().default(false),
  /** Preço de referência em centavos; o preço real é o da loja */
  priceCents: integer("price_cents"),
  /** Identificador do produto na App Store / Google Play */
  storeProductId: text("store_product_id").unique(),
  status: text("status", { enum: ["rascunho", "em-breve", "publicado"] }).notNull().default("rascunho"),
  notice: text("notice"),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Nome, descrição e aviso em outros idiomas: { en: {...}, es: {...} } */
  i18n: jsonb("i18n").$type<ContentI18n<DeckTexts>>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Cartas dos baralhos oficiais. Só as "aprovada" chegam ao app. */
export const cards = pgTable(
  "cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Código da linha na planilha; é por ele que a importação atualiza a carta */
    code: text("code").notNull().unique(),
    deckId: text("deck_id")
      .notNull()
      .references(() => decks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    text: text("text").notNull(),
    kind: text("kind", { enum: ["desafio", "pergunta", "votacao"] }).notNull().default("desafio"),
    intensity: text("intensity", { enum: ["leve", "media", "quente"] }).notNull().default("leve"),
    points: integer("points").notNull(),
    /** Doses no modo com bebida; vazio = a carta não tem versão com bebida */
    doses: integer("doses"),
    status: text("status", { enum: ["rascunho", "revisada", "aprovada"] }).notNull().default("rascunho"),
    /** Crédito pra cartas sugeridas pela comunidade, ex.: "@fulano" */
    credit: text("credit"),
    /** Título e texto em outros idiomas: { en: {...}, es: {...} } */
    i18n: jsonb("i18n").$type<ContentI18n<CardTexts>>(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("cards_deck_status_idx").on(t.deckId, t.status),
    check("cards_points_check", sql`${t.points} between 1 and 10`),
    check("cards_doses_check", sql`${t.doses} is null or ${t.doses} between 1 and 5`),
  ]
);

/**
 * O que cada pessoa comprou (ou ganhou). Uma linha por compra:
 *  - "deck:<id>"           → libera um baralho oficial
 *  - "custom-deck-slot"    → +1 baralho próprio
 * transaction_id evita contar a mesma compra da loja duas vezes.
 */
export const entitlements = pgTable(
  "entitlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    product: text("product").notNull(),
    source: text("source", { enum: ["loja", "promo", "admin"] }).notNull(),
    transactionId: text("transaction_id").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("entitlements_user_idx").on(t.userId)]
);

/** Baralhos criados pelos próprios jogadores. */
export const customDecks = pgTable(
  "custom_decks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("custom_decks_user_idx").on(t.userId)]
);

export const customCards = pgTable(
  "custom_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customDeckId: uuid("custom_deck_id")
      .notNull()
      .references(() => customDecks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    text: text("text").notNull(),
    points: integer("points").notNull().default(3),
    doses: integer("doses"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("custom_cards_deck_idx").on(t.customDeckId),
    check("custom_cards_points_check", sql`${t.points} between 1 and 10`),
    check("custom_cards_doses_check", sql`${t.doses} is null or ${t.doses} between 1 and 5`),
  ]
);
