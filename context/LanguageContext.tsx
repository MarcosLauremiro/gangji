import { getLocales } from "expo-localization";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DICTIONARIES, Lang, LANGS, StringKey, translate, Vars } from "../lib/i18n";
import { readJson, writeJson } from "../lib/storage";

/** "auto" segue o idioma do celular */
export type LangPref = "auto" | Lang;

/** Idioma do celular, quando é um dos que o app tem; senão português */
export function deviceLang(): Lang {
  try {
    for (const l of getLocales()) {
      const code = (l.languageCode ?? "").toLowerCase() as Lang;
      if (LANGS.includes(code)) return code;
    }
  } catch {
    // sem informação do aparelho: fica no padrão
  }
  return "pt";
}

let current: Lang = deviceLang();

/** Idioma atual, pra código fora dos componentes (mensagens de erro, formatação) */
export const currentLang = () => current;
/** Tradução fora dos componentes */
export const tr = (key: StringKey, vars?: Vars) => translate(current, key, vars);

interface LanguageValue {
  lang: Lang;
  pref: LangPref;
  setPref: (pref: LangPref) => void;
  t: (key: StringKey, vars?: Vars) => string;
}

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<LangPref>("auto");
  const [device] = useState(deviceLang);
  const lang: Lang = pref === "auto" ? device : pref;
  current = lang;

  useEffect(() => {
    readJson<LangPref>("language").then((saved) => {
      if (saved === "auto" || (saved && LANGS.includes(saved))) setPrefState(saved);
    });
  }, []);

  const setPref = useCallback((p: LangPref) => {
    setPrefState(p);
    writeJson("language", p);
  }, []);

  const t = useCallback((key: StringKey, vars?: Vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, pref, setPref, t }), [lang, pref, setPref, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage precisa estar dentro de <LanguageProvider>");
  return ctx;
}

/** Atalho: const t = useT(); t("jogo.cumpriu") */
export function useT() {
  return useLanguage().t;
}

export { DICTIONARIES };
