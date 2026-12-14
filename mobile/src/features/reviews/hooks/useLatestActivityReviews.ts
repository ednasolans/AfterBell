import { useQuery } from "@tanstack/react-query";

import { fetchActivityReviews } from "../api/fetchActivityReviews";
import { LATEST_REVIEWS_COUNT } from "../types";
import { reviewKeys } from "./reviewKeys";

// The newest reviews, for the activity detail
export function useLatestActivityReviews(activityId: string) {
  return useQuery({
    queryKey: reviewKeys.latest(activityId),
    queryFn: () =>
      fetchActivityReviews({
        activityId,
        limit: LATEST_REVIEWS_COUNT,
        offset: 0,
      }),
  });
}
