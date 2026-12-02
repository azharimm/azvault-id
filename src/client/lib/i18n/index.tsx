import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { en } from "./dictionaries/en";
import { id, type MessageKey, type Messages } from "./dictionaries/id";
import { localizeMessage } from "./errors";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  type Language,
} from "./types";

export { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from "./types";
export type { Language } from "./types";
export type { MessageKey, Messages } from "./dictionaries/id";
export { id, en, localizeMessage };

const DICTIONARIES: Record<Language, Messages> = { id, en };

export type TranslateVars = Record<string, string | number>;

export function interpolate(template: string, vars?: TranslateVars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

export function translate(
  language: Language,
  key: MessageKey,
  vars?: TranslateVars,
): string {
  const dict = DICTIONARIES[language] ?? DICTIONARIES[DEFAULT_LANGUAGE];
  return interpolate(dict[key], vars);
}

export function loadLanguage(): Language {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_LANGUAGE;
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === "en" ? "en" : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(language: Language): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    }
  } catch {
    /* best-effort persistence */
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
    document.title = translate(language, "meta.title");
  }
}

type I18nContextValue = {
  language: Language;
  locale: string;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey, vars?: TranslateVars) => string;
  localize: (message: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => loadLanguage());

  useEffect(() => {
    saveLanguage(language);
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, vars?: TranslateVars) => translate(language, key, vars),
    [language],
  );

  const localize = useCallback(
    (message: string) => localizeMessage(message, language),
    [language],
  );

  const locale = language === "en" ? "en-US" : "id-ID";

  const value = useMemo<I18nContextValue>(
    () => ({ language, locale, setLanguage, t, localize }),
    [language, locale, setLanguage, t, localize],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside <I18nProvider>.");
  }
  return context;
}
