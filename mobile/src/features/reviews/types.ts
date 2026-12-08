import { type ItemPhoto } from "@/lib/photos";

// Same bucket as the migration create_activity_reviews (#206)
export const REVIEW_PHOTOS_BUCKET = "review-photos";

// What the family fills in: null means "no rating chosen yet"
export interface ActivityReviewForm {
  rating: number | null;
  body: string;
  photos: ItemPhoto[];
}

export const EMPTY_ACTIVITY_REVIEW_FORM: ActivityReviewForm = {
  rating: null,
  body: "",
  photos: [],
};

// The review of the logged-in family for one activity
export interface FamilyReview {
  id: string;
  rating: number;
  body: string | null;
  // Paths in the bucket review-photos, in order
  photoPaths: string[];
  // The logged-in account wrote it, so it can edit and delete it
  isMine: boolean;
}

export interface MyActivityReview {
  // Null when the family has not reviewed the activity
  review: FamilyReview | null;
  // The family can write a review now (accepted and not reviewed yet)
  canReview: boolean;
}
