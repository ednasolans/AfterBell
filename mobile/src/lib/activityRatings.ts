import { type ActivityRating } from "./ratings";
import { supabase } from "./supabase";

// The rating of the activities that have reviews; the others are not in the map
export async function fetchActivityRatings(
  activityIds: string[],
): Promise<Map<string, ActivityRating>> {
  const { data, error } = await supabase.rpc("activity_ratings", {
    p_activity_ids: activityIds,
  });
  if (error) {
    throw new Error(error.message);
  }
  return new Map(
    data.map((row) => [
      row.activity_id,
      { averageRating: row.average_rating, reviewCount: row.review_count },
    ]),
  );
}
