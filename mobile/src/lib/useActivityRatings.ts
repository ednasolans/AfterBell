import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";

import { fetchActivityRatings } from "./activityRatings";
import { type ActivityRating } from "./ratings";

// Starts with the root key of the reviews, so saving or deleting a review
// (which refreshes ["reviews"]) also refreshes the ratings
export const activityRatingsKey = (activityIds: readonly string[]) =>
  [
    "reviews",
    "ratings",
    [...activityIds].sort((a, b) => a.localeCompare(b)),
  ] as const;

// The ratings of the activities a list shows, in one request
export function useActivityRatings(activityIds: readonly string[]) {
  return useQuery({
    queryKey: activityRatingsKey(activityIds),
    queryFn: () => fetchActivityRatings([...activityIds]),
    enabled: activityIds.length > 0,
    // A list that loads more pages keeps the ratings it already shows
    placeholderData: keepPreviousData,
  });
}

// The rating to show for one activity: undefined while it is not known
// (loading, error, or a placeholder that does not include it), null when the
// activity has no reviews
export function ratingOf(
  ratings: Pick<
    UseQueryResult<Map<string, ActivityRating>>,
    "data" | "isPlaceholderData"
  >,
  activityId: string,
): ActivityRating | null | undefined {
  if (!ratings.data) {
    return undefined;
  }
  const rating = ratings.data.get(activityId);
  if (rating) {
    return rating;
  }
  return ratings.isPlaceholderData ? undefined : null;
}
