import { useInfiniteQuery } from "@tanstack/react-query";

import { fetchActivityReviews } from "../api/fetchActivityReviews";
import { REVIEWS_PAGE_SIZE } from "../types";
import { reviewKeys } from "./reviewKeys";

// The pages of reviews of an activity, loaded one after another. A full page
// means there may be more; a shorter one is the last. The page parameter is
// the offset of the next page.
export function useActivityReviews(activityId: string) {
  return useInfiniteQuery({
    queryKey: reviewKeys.list(activityId),
    queryFn: ({ pageParam }) =>
      fetchActivityReviews({
        activityId,
        limit: REVIEWS_PAGE_SIZE,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === REVIEWS_PAGE_SIZE
        ? allPages.length * REVIEWS_PAGE_SIZE
        : undefined,
  });
}
