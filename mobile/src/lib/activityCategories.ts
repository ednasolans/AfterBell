import { type Language } from "./i18n/language";

export const ACTIVITY_CATEGORIES = [
  "football",
  "basketball",
  "tennis",
  "swimming",
  "dance",
  "drama",
  "music",
  "language",
  "art",
  "tutoring",
  "other",
] as const;

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ACTIVITY_CATEGORY_LABELS: Record<ActivityCategory, string> = {
  football: "Football",
  basketball: "Basketball",
  tennis: "Tennis",
  swimming: "Swimming",
  dance: "Dance",
  drama: "Drama",
  music: "Music",
  language: "Language",
  art: "Art",
  tutoring: "Tutoring",
  other: "Other",
};

// Keep the original catalogue usable while the server is loading or offline.
const FALLBACK_LABELS: Record<Language, Record<ActivityCategory, string>> = {
  en: ACTIVITY_CATEGORY_LABELS,
  ca: {
    football: "Futbol",
    basketball: "Bàsquet",
    tennis: "Tennis",
    swimming: "Natació",
    dance: "Dansa",
    drama: "Teatre",
    music: "Música",
    language: "Idiomes",
    art: "Art",
    tutoring: "Reforç escolar",
    other: "Altres",
  },
  es: {
    football: "Fútbol",
    basketball: "Baloncesto",
    tennis: "Tenis",
    swimming: "Natación",
    dance: "Danza",
    drama: "Teatro",
    music: "Música",
    language: "Idiomas",
    art: "Arte",
    tutoring: "Refuerzo escolar",
    other: "Otros",
  },
};

export type CategoryLabels = {
  name: string;
  labels: Record<Language, string>;
};

export function categoryLabel(
  name: string,
  language: Language = "en",
  catalogue?: readonly CategoryLabels[],
): string {
  const category = catalogue?.find((item) => item.name === name);
  if (category) return category.labels[language];

  if (Object.hasOwn(FALLBACK_LABELS[language], name)) {
    return FALLBACK_LABELS[language][name as ActivityCategory];
  }
  const words = name.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function categoryOptions(
  categories: readonly { name: string }[] | undefined,
  language: Language = "en",
  catalogue?: readonly CategoryLabels[],
): { value: string; label: string }[] {
  const names = categories?.map(({ name }) => name) ?? ACTIVITY_CATEGORIES;
  return names
    .map((name) => ({
      value: name,
      label: categoryLabel(name, language, catalogue),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, language));
}
