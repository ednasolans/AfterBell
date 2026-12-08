import { useQuery } from "@tanstack/react-query";

import { fetchMyActivityReview } from "../api/fetchMyActivityReview";
import { reviewKeys } from "./reviewKeys";

export function useMyActivityReview(activityId: string) {
  return useQuery({
    queryKey: reviewKeys.mine(activityId),
    queryFn: () => fetchMyActivityReview(activityId),
  });
}
