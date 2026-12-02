import { type TranslationKey } from "@/lib/i18n/i18n";
// Values of activities.status (CHECK constraint). Only published activities
// are visible to customers; new activities start as drafts.
export const ACTIVITY_STATUSES = ["draft", "published"] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const ACTIVITY_STATUS_LABEL_KEYS: Record<
  ActivityStatus,
  TranslationKey
> = {
  draft: "draft",
  published: "published",
};
