export const LANGUAGES = ["ca", "es", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  ca: "Català",
  es: "Español",
  en: "English",
};

export const FALLBACK_LANGUAGE: Language = "en";
export const LANGUAGE_PREFERENCE_KEY = "preferred_language";

export function resolveLanguage(
  preference: unknown,
  locales: readonly { languageCode: string | null }[],
): Language {
  const preferred = LANGUAGES.find((language) => language === preference);
  if (preferred) return preferred;

  for (const { languageCode } of locales) {
    const supported = LANGUAGES.find((language) => language === languageCode);
    if (supported) return supported;
  }

  return FALLBACK_LANGUAGE;
}
