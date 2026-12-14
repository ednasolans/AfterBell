import { tr, translateEnglish, type TranslationKey } from "@/lib/i18n/i18n";
import { type ActivityRow, toActivity } from "@/lib/activity";
import { fetchContacts } from "@/lib/providerContacts";
import { supabase } from "@/lib/supabase";

import {
  RECOMMENDATION_STATUSES,
  type Recommendation,
  type RecommendationsPage,
  type RecommendationStatus,
} from "../types";

// The Edge Function accepts at most 40
export const RECOMMENDATIONS_PAGE_SIZE = 20;

export const RECOMMENDATIONS_ERROR_KEYS: Readonly<
  Record<string, TranslationKey | undefined>
> = {
  forbidden: "onlyCustomersHaveRecommendations",
  unauthorized: "pleaseLogInAgainToSeeYour",
};
export const DEFAULT_RECOMMENDATIONS_ERROR_KEY =
  "yourRecommendationsCouldNotBeLoadedPlease";
export const DEFAULT_RECOMMENDATIONS_ERROR = translateEnglish(
  DEFAULT_RECOMMENDATIONS_ERROR_KEY,
);

export interface ItemBody {
  activity: ActivityRow;
  matched_profiles: { id: string; first_name: string }[];
  distance_meters: number | null;
}

export function isStatus(value: unknown): value is RecommendationStatus {
  return RECOMMENDATION_STATUSES.some((status) => status === value);
}

// Read mapper: the body of the Edge Function -> app types. A body the app does
// not understand is an error, never an empty list without explanation.
export function toRecommendationsPage(data: unknown): RecommendationsPage {
  const body = (data ?? {}) as {
    status?: unknown;
    activities?: ItemBody[];
    pagination?: { has_more?: unknown };
  };
  if (!isStatus(body.status) || !Array.isArray(body.activities)) {
    throw new Error(tr(DEFAULT_RECOMMENDATIONS_ERROR_KEY));
  }
  return {
    status: body.status,
    recommendations: body.activities.map((item) => ({
      activity: toActivity(item.activity),
      matchedProfiles: item.matched_profiles.map((profile) => ({
        id: profile.id,
        firstName: profile.first_name,
      })),
      // Filled by withProviderNames: the function only returns the activity
      providerName: null,
      distanceMeters: item.distance_meters,
    })),
    hasMore: body.pagination?.has_more === true,
  };
}

// The function answers { error: { code, message } }; Supabase keeps the
// response in error.context
export async function readErrorCode(
  error: unknown,
): Promise<string | undefined> {
  const context = (error as { context?: { json?: () => Promise<unknown> } })
    .context;
  if (typeof context?.json !== "function") {
    return undefined;
  }
  try {
    const body = (await context.json()) as { error?: { code?: string } };
    return body.error?.code;
  } catch {
    return undefined;
  }
}

// Adds the name of each provider, which the cards show
export async function withProviderNames<
  T extends { recommendations: Recommendation[] },
>(page: T): Promise<T> {
  const providerIds = Array.from(
    new Set(page.recommendations.map((item) => item.activity.providerId)),
  );
  const contacts = await fetchContacts(providerIds);
  return {
    ...page,
    recommendations: page.recommendations.map((item) => ({
      ...item,
      providerName: contacts.get(item.activity.providerId)?.name ?? null,
    })),
  };
}

// One page of the recommendations of the logged-in customer. Page 0 is the
// first one. The function only knows the family of the session, so there is
// no way to ask for another customer's recommendations. The activities of
// profileId (the active profile) go first among the ones that fit as many
// profiles.
export async function fetchRecommendations(
  page = 0,
  profileId: string | null = null,
): Promise<RecommendationsPage> {
  const { data, error } = await supabase.functions.invoke("recommendations", {
    body: {
      limit: RECOMMENDATIONS_PAGE_SIZE,
      offset: page * RECOMMENDATIONS_PAGE_SIZE,
      profile_id: profileId,
    },
  });
  if (error) {
    const code = await readErrorCode(error);
    throw new Error(
      tr(
        (code && RECOMMENDATIONS_ERROR_KEYS[code]) ||
          DEFAULT_RECOMMENDATIONS_ERROR_KEY,
      ),
    );
  }
  return withProviderNames(toRecommendationsPage(data));
}
