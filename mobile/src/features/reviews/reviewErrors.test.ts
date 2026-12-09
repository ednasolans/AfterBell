import { PHOTO_UPLOAD_ERROR } from "@/lib/photos";

import {
  REVIEW_NOT_EDITABLE_ERROR,
  toReviewErrorMessage,
} from "./reviewErrors";

const GENERIC = "Generic message";

describe("toReviewErrorMessage", () => {
  it("returns null when there is no error", () => {
    expect(toReviewErrorMessage(null, GENERIC)).toBeNull();
  });

  it.each([
    [
      "Only families accepted in this activity can review it",
      "Only families accepted in this activity can review it.",
    ],
    [
      "Your family has already reviewed this activity",
      "Your family has already reviewed this activity.",
    ],
    [
      "Only families can review activities",
      "Only families can review activities.",
    ],
    [PHOTO_UPLOAD_ERROR, "The photos could not be uploaded"],
    [
      REVIEW_NOT_EDITABLE_ERROR,
      "The review does not exist or you cannot change it",
    ],
  ])("translates the known message %j", (message, expected) => {
    expect(toReviewErrorMessage(new Error(message), GENERIC)).toBe(expected);
  });

  it("uses the generic message for an unknown error", () => {
    expect(toReviewErrorMessage(new Error("connection lost"), GENERIC)).toBe(
      GENERIC,
    );
  });
});
