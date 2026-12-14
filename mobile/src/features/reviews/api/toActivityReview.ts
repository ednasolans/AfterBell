import { type Database } from "@/lib/database.types";

import { type ActivityReview } from "../types";

export type ActivityReviewRow =
  Database["public"]["Functions"]["list_activity_reviews"]["Returns"][number];

export function toActivityReview(row: ActivityReviewRow): ActivityReview {
  return {
    id: row.id,
    rating: row.rating,
    // The generated types do not know that the review text can be NULL
    body: row.body as string | null,
    photoPaths: row.photo_paths,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
