import { supabase } from "@/lib/supabase";

import { type ActivityReview } from "../types";
import { toActivityReview } from "./toActivityReview";

export type FetchActivityReviewsInput = {
  activityId: string;
  limit: number;
  offset: number;
};

// Newest first
export async function fetchActivityReviews({
  activityId,
  limit,
  offset,
}: FetchActivityReviewsInput): Promise<ActivityReview[]> {
  const { data, error } = await supabase.rpc("list_activity_reviews", {
    p_activity_id: activityId,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data.map(toActivityReview);
}
