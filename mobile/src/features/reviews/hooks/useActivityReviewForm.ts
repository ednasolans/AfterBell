import { useState } from "react";

import { hasErrors } from "@/lib/validation";

import { EMPTY_ACTIVITY_REVIEW_FORM, type ActivityReviewForm } from "../types";
import { validateActivityReview } from "../validation";

type UseActivityReviewFormOptions = {
  // Starting values: empty to write a review, the saved review to edit it
  initialForm?: ActivityReviewForm;
  // Saves the form; it must throw if saving fails
  onSubmit: (form: ActivityReviewForm) => Promise<unknown>;
};

export function useActivityReviewForm({
  initialForm = EMPTY_ACTIVITY_REVIEW_FORM,
  onSubmit,
}: UseActivityReviewFormOptions) {
  const [form, setForm] = useState<ActivityReviewForm>(initialForm);
  const [submitted, setSubmitted] = useState(false);

  // Errors are only shown after the first attempt to save, then they update while typing
  const errors = submitted ? validateActivityReview(form) : {};

  function updateField<K extends keyof ActivityReviewForm>(
    field: K,
    value: ActivityReviewForm[K],
  ) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  // Returns true when the review has been saved
  async function submit(): Promise<boolean> {
    setSubmitted(true);
    if (hasErrors(validateActivityReview(form))) {
      return false;
    }
    try {
      await onSubmit(form);
      return true;
    } catch {
      // The mutation keeps the error, and the form shows it
      return false;
    }
  }

  return { form, updateField, errors, submit };
}
