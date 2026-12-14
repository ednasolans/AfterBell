import { supabase } from "@/lib/supabase";

import { type MyActivityReview } from "../types";
import { toMyActivityReview } from "./toMyActivityReview";

// The review of the logged-in family for an activity, and whether it can write one
export async function fetchMyActivityReview(
  activityId: string,
): Promise<MyActivityReview> {
  const { data, error } = await supabase.rpc("my_activity_review", {
    p_activity_id: activityId,
  });
  if (error) {
    throw new Error(error.message);
  }
  // The function always returns one row
  const [row] = data;
  if (!row) {
    throw new Error("The review could not be loaded");
  }
  return toMyActivityReview(row);
}
