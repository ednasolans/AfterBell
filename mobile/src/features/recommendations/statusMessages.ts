import { type TranslationKey } from "@/lib/i18n/i18n";
import { type RecommendationStatus } from "./types";

// Why there are no recommendations; OK always has a page of them
export type EmptyRecommendationStatus = Exclude<RecommendationStatus, "OK">;

// What the customer can do about it. The screen decides where each one leads.
export type RecommendationAction =
  | "setTown"
  | "addProfile"
  | "completeProfile"
  | "searchActivities"
  | "seeAllActivities";

export const RECOMMENDATION_ACTION_LABEL_KEYS: Record<
  RecommendationAction,
  TranslationKey
> = {
  setTown: "setYourTown",
  addProfile: "addAProfile",
  completeProfile: "addInterests",
  searchActivities: "searchActivities",
  seeAllActivities: "seeAllActivities",
};

// One message per status of the endpoint, never guessed by the app
export const EMPTY_RECOMMENDATIONS: Record<
  EmptyRecommendationStatus,
  { message: TranslationKey; actions: readonly RecommendationAction[] }
> = {
  NO_CITY: {
    message: "recommendationsNeedTown",
    actions: ["setTown"],
  },
  NO_PROFILES: {
    message: "recommendationsNeedFamilyProfile",
    actions: ["addProfile"],
  },
  INCOMPLETE_PROFILES: {
    message: "recommendationsNeedInterests",
    actions: ["completeProfile"],
  },
  NO_MATCHES: {
    message: "noMatchingRecommendations",
    actions: ["searchActivities", "seeAllActivities"],
  },
};
