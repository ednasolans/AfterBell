import { type TranslationKey } from "@/lib/i18n/i18n";

export const EVENT_TYPES = [
  "sport",
  "cultural",
  "leisure",
  "gastronomy",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABEL_KEYS: Record<EventType, TranslationKey> = {
  sport: "sport",
  cultural: "cultural",
  leisure: "leisure",
  gastronomy: "gastronomy",
};
