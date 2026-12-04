const LANGUAGE_NAMES = {
  ca: "Catalan",
  es: "Spanish",
  en: "English",
} as const;

export type AiLocale = keyof typeof LANGUAGE_NAMES;

export const DEFAULT_AI_LOCALE: AiLocale = "en";

export function isAiLocale(value: unknown): value is AiLocale {
  return typeof value === "string" && Object.hasOwn(LANGUAGE_NAMES, value);
}

export function languageName(locale: AiLocale): string {
  return LANGUAGE_NAMES[locale];
}
