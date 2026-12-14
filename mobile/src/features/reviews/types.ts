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

// A review as the list of an activity shows it, without its author (team decision)
export interface ActivityReview {
  id: string;
  rating: number;
  body: string | null;
  // Paths in the bucket review-photos, in order
  photoPaths: string[];
  createdAt: string;
  updatedAt: string;
}

// The newest reviews shown in the activity detail
export const LATEST_REVIEWS_COUNT = 3;
// Reviews per page in the screen with all of them
export const REVIEWS_PAGE_SIZE = 20;
