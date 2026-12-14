import { type Database } from "@/lib/database.types";

import {
  type ActivityReviewForm,
  type FamilyReview,
  type MyActivityReview,
} from "../types";

export type MyActivityReviewRow =
  Database["public"]["Functions"]["my_activity_review"]["Returns"][number];

export function toMyActivityReview(row: MyActivityReviewRow): MyActivityReview {
  // The generated types do not know that the review columns are NULL when the
  // family has not reviewed the activity yet
  const reviewId = row.review_id as string | null;
  if (reviewId === null) {
    return { review: null, canReview: row.can_review };
  }
  return {
    review: {
      id: reviewId,
      rating: row.rating,
      body: row.body as string | null,
      photoPaths: row.photo_paths,
      isMine: row.is_mine,
    },
    canReview: row.can_review,
  };
}

// The review as the form shows it to edit it
export function toActivityReviewForm(review: FamilyReview): ActivityReviewForm {
  return {
    rating: review.rating,
    body: review.body ?? "",
    photos: review.photoPaths.map((path) => ({ kind: "saved", path })),
  };
}
