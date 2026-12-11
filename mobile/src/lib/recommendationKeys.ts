export const recommendationKeys = {
  all: ["recommendations"] as const,
  // The order depends on the profile the customer is exploring for
  forProfile: (profileId: string | null) =>
    [...recommendationKeys.all, profileId] as const,
  // Reasons are written in the language of the app
  ai: (profileId: string | null, locale: string) =>
    [...recommendationKeys.all, "ai", profileId, locale] as const,
};
