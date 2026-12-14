import { type MyActivityReviewRow } from "@/features/reviews/api/toMyActivityReview";
import { type FamilyReview } from "@/features/reviews/types";

// What my_activity_review returns when the family has no review: the columns of
// the review are NULL, although the generated types do not say so
export const NO_REVIEW_ROW = {
  review_id: null,
  rating: null,
  body: null,
  photo_paths: null,
  is_mine: null,
  can_review: true,
} as unknown as MyActivityReviewRow;

export const MY_REVIEW_ROW: MyActivityReviewRow = {
  review_id: "review-1",
  rating: 4,
  body: "Great",
  photo_paths: ["review-1/a.jpg", "review-1/b.jpg"],
  is_mine: true,
  can_review: false,
};

export const FAMILY_REVIEW: FamilyReview = {
  id: "review-1",
  rating: 4,
  body: "Great",
  photoPaths: ["review-1/a.jpg", "review-1/b.jpg"],
  isMine: true,
};
