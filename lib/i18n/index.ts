import { en } from "./en";
import { es } from "./es";
import { pt } from "./pt";

export const LANGS = ["pt", "en", "es"] as const;
export type Lang = (typeof LANGS)[number];

/** Nome de cada idioma escrito nele mesmo (pra lista de Ajustes) */
export const LANG_NAMES: Record<Lang, string> = { pt: "Português", en: "English", es: "Español" };
/** Locale pra formatar números e preços */
export const LANG_LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-419" };

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Mesmo formato do português, com textos de outro idioma */
export type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type Strings = Shape<typeof pt>;
export type StringKey = Leaves<typeof pt>;
export type Vars = Record<string, string | number>;

export const DICTIONARIES: Record<Lang, Strings> = { pt, en, es };

function lookup(dict: Strings, key: string): string | undefined {
  let node: unknown = dict;
  for (const part of key.split(".")) {
    if (node && typeof node === "object") node = (node as Record<string, unknown>)[part];
    else return undefined;
  }
  return typeof node === "string" ? node : undefined;
}

/** O português tem esse texto? (pra saber se um código de erro tem tradução) */
export const hasKey = (key: string) => lookup(pt, key) !== undefined;

/** Texto no idioma pedido; se faltar, cai no português. {nome} vira vars.nome */
export function translate(lang: Lang, key: StringKey, vars?: Vars): string {
  const raw = lookup(DICTIONARIES[lang], key) ?? lookup(pt, key) ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : raw;
}

// ---- Conteúdo (baralhos e cartas) ----

/** Traduções que vêm junto com o conteúdo, por idioma (o português é o texto principal) */
export type ContentI18n<T> = Partial<Record<Exclude<Lang, "pt">, Partial<T>>> | null | undefined;

/** Troca os campos traduzíveis pelos do idioma, quando existem */
export function localize<T extends object, K extends keyof T>(item: T & { i18n?: ContentI18n<Pick<T, K>> }, lang: Lang, fields: K[]): T {
  if (lang === "pt" || !item.i18n) return item;
  const tr = item.i18n[lang];
  if (!tr) return item;
  const out = { ...item };
  for (const f of fields) {
    const v = tr[f];
    if (v !== undefined && v !== null && v !== "") out[f] = v as T[K];
  }
  return out;
}

/** Escolhe a forma do singular (n = 1) ou do plural; as duas recebem {n} */
export function plural(t: (key: StringKey, vars?: Vars) => string, n: number, one: StringKey, many: StringKey) {
  return t(n === 1 ? one : many, { n });
}
