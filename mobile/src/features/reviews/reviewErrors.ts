import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import { PHOTO_UPLOAD_ERROR } from "@/lib/photos";

// Thrown by the api when no row changed: RLS does not fail on another account's review
export const REVIEW_NOT_EDITABLE_ERROR =
  "The review does not exist or you cannot change it";

// Messages of the errors of the database and of the api
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  [
    "Only families accepted in this activity can review it",
    "onlyAcceptedFamiliesCanReview",
  ],
  [
    "Your family has already reviewed this activity",
    "yourFamilyHasAlreadyReviewed",
  ],
  ["Only families can review activities", "onlyFamiliesCanReview"],
  [PHOTO_UPLOAD_ERROR, "photosCouldNotBeUploaded"],
  [REVIEW_NOT_EDITABLE_ERROR, "reviewNotEditable"],
]);

export function toReviewErrorMessage(
  error: Error | null,
  genericMessage: string,
): string | null {
  if (!error) return null;

  const key = KNOWN_ERROR_KEYS.get(error.message);
  return key ? tr(key) : genericMessage;
}
