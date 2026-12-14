import { emptyToNull } from "@/lib/text";

import { type ActivityReviewForm } from "../types";

// Only the columns the app may send: the author, the family and the dates are
// set by the database
export function toActivityReviewFields(form: ActivityReviewForm): {
  rating: number;
  body: string | null;
} {
  if (form.rating === null) {
    throw new Error("The review form was not validated");
  }
  return { rating: form.rating, body: emptyToNull(form.body) };
}
