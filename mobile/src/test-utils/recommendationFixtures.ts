import { type Tables } from "@/lib/database.types";
import { type RecommendationActionHandlers } from "@/features/recommendations/components/RecommendationsStatus";
import {
  type AiRecommendation,
  type AiRecommendationsResult,
  type Recommendation,
  type RecommendationsPage,
} from "@/features/recommendations/types";

import { ACTIVITY } from "./activityFixtures";

// Shared by the tests of the recommendations

// A row of `activities`, as the Edge Functions return it
export const ACTIVITY_ROW: Tables<"activities"> = {
  id: "activity-1",
  provider_id: "provider-1",
  address_id: "address-1",
  title: "Football for kids",
  description: null,
  category: "football",
  is_tutor: false,
  type: "whole_year",
  start_date: null,
  end_date: null,
  event_type: null,
  photo_path: null,
  target_age_ranges: ["7-9"],
  schedule: [{ day: "monday", startTime: "17:00", endTime: "18:00" }],
  price: 10,
  price_period: "per_month",
  max_participants: 10,
  status: "published",
  created_at: "2026-10-20T08:00:00Z",
  updated_at: "2026-10-20T08:00:00Z",
  search_normalized: "football for kids",
  unlimited_participants: false,
};

export function makeRecommendation(
  overrides: Partial<Recommendation> = {},
): Recommendation {
  return {
    activity: { ...ACTIVITY, status: "published" },
    matchedProfiles: [{ id: "profile-1", firstName: "Marc" }],
    providerName: "Pool club",
    distanceMeters: 120,
    ...overrides,
  };
}

export function makePage(
  overrides: Partial<RecommendationsPage> = {},
): RecommendationsPage {
  return {
    status: "OK",
    recommendations: [makeRecommendation()],
    hasMore: false,
    ...overrides,
  };
}

// One mock per action of the empty states
export function makeRecommendationActions(): RecommendationActionHandlers {
  return {
    setTown: jest.fn(),
    addProfile: jest.fn(),
    completeProfile: jest.fn(),
    searchActivities: jest.fn(),
    seeAllActivities: jest.fn(),
  };
}

export function makeAiRecommendation(
  overrides: Partial<AiRecommendation> = {},
): AiRecommendation {
  return { ...makeRecommendation(), reason: "Close to home.", ...overrides };
}

export function makeAiResult(
  overrides: Partial<AiRecommendationsResult> = {},
): AiRecommendationsResult {
  return {
    status: "OK",
    source: "ai",
    recommendations: [makeAiRecommendation()],
    ...overrides,
  };
}
