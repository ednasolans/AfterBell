import { type ItemPhoto } from "@/lib/photos";

import { type ActivityReviewForm } from "./types";
import {
  MAX_REVIEW_PHOTOS,
  REVIEW_BODY_MAX_LENGTH,
  validateActivityReview,
} from "./validation";

const VALID: ActivityReviewForm = { rating: 4, body: "Great", photos: [] };

function photos(count: number): ItemPhoto[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: "saved" as const,
    path: `review-1/photo-${index + 1}.jpg`,
  }));
}

describe("validateActivityReview", () => {
  it("accepts a valid review", () => {
    expect(validateActivityReview(VALID)).toEqual({});
  });

  it.each([1, 5])("accepts the rating %i", (rating) => {
    expect(validateActivityReview({ ...VALID, rating })).toEqual({});
  });

  it.each([null, 0, 6, 2.5])("rejects the rating %j", (rating) => {
    expect(validateActivityReview({ ...VALID, rating }).rating).toBe(
      "Choose a rating from 1 to 5",
    );
  });

  it("accepts an empty text", () => {
    expect(validateActivityReview({ ...VALID, body: "" })).toEqual({});
  });

  it("accepts a text of exactly the maximum length", () => {
    const body = "a".repeat(REVIEW_BODY_MAX_LENGTH);

    expect(validateActivityReview({ ...VALID, body })).toEqual({});
  });

  it("rejects a text one character over the maximum", () => {
    const body = "a".repeat(REVIEW_BODY_MAX_LENGTH + 1);

    expect(validateActivityReview({ ...VALID, body }).body).toBe(
      `The text can have up to ${REVIEW_BODY_MAX_LENGTH} characters`,
    );
  });

  it("does not count the spaces around the text", () => {
    const body = ` ${"a".repeat(REVIEW_BODY_MAX_LENGTH)} `;

    expect(validateActivityReview({ ...VALID, body })).toEqual({});
  });

  it("accepts the maximum number of photos", () => {
    expect(
      validateActivityReview({ ...VALID, photos: photos(MAX_REVIEW_PHOTOS) }),
    ).toEqual({});
  });

  it("rejects one photo over the maximum", () => {
    expect(
      validateActivityReview({
        ...VALID,
        photos: photos(MAX_REVIEW_PHOTOS + 1),
      }).photos,
    ).toBe(`You can add up to ${MAX_REVIEW_PHOTOS} photos`);
  });

  it("does not change the form", () => {
    const form = { ...VALID, photos: photos(1) };
    const copy = structuredClone(form);

    validateActivityReview(form);

    expect(form).toEqual(copy);
  });
});
