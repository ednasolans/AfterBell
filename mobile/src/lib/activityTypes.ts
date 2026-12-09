import { type TranslationKey } from "@/lib/i18n/i18n";
export const ACTIVITY_TYPES = ["whole_year", "event", "temporary"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_TYPE_LABEL_KEYS: Record<ActivityType, TranslationKey> = {
  whole_year: "activity",
  temporary: "temporary",
  event: "event",
};
