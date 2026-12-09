import { tr } from "@/lib/i18n/i18n";

import { type ActivityReviewForm } from "./types";

// Same limits as the CHECK constraints of activity_reviews and activity_review_photos
export const REVIEW_RATING_MIN = 1;
export const REVIEW_RATING_MAX = 5;
export const REVIEW_BODY_MAX_LENGTH = 1000;
export const MAX_REVIEW_PHOTOS = 3;

export type ActivityReviewErrors = Partial<
  Record<keyof ActivityReviewForm, string>
>;

function isValidRating(rating: number | null): boolean {
  return (
    rating !== null &&
    Number.isInteger(rating) &&
    rating >= REVIEW_RATING_MIN &&
    rating <= REVIEW_RATING_MAX
  );
}

export function validateActivityReview(
  form: ActivityReviewForm,
): ActivityReviewErrors {
  const errors: ActivityReviewErrors = {};
  if (!isValidRating(form.rating)) {
    errors.rating = tr("chooseARating");
  }
  // The text is optional: an empty one is valid
  if (form.body.trim().length > REVIEW_BODY_MAX_LENGTH) {
    errors.body = tr("reviewBodyMaxLength", { max: REVIEW_BODY_MAX_LENGTH });
  }
  if (form.photos.length > MAX_REVIEW_PHOTOS) {
    errors.photos = tr("youCanAddUpToPhotos", { max: MAX_REVIEW_PHOTOS });
  }
  return errors;
}
