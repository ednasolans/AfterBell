import {
  FAMILY_REVIEW,
  MY_REVIEW_ROW,
  NO_REVIEW_ROW,
} from "@/test-utils/reviewFixtures";

import { toActivityReviewForm, toMyActivityReview } from "./toMyActivityReview";

describe("toMyActivityReview", () => {
  it("has no review when the family has not reviewed the activity", () => {
    expect(toMyActivityReview(NO_REVIEW_ROW)).toEqual({
      review: null,
      canReview: true,
    });
  });

  it("maps the review of the family", () => {
    expect(toMyActivityReview(MY_REVIEW_ROW)).toEqual({
      review: FAMILY_REVIEW,
      canReview: false,
    });
  });

  it("keeps a review without text", () => {
    const { review } = toMyActivityReview({
      ...MY_REVIEW_ROW,
      body: null as never,
    });

    expect(review?.body).toBeNull();
  });

  it("marks a review of another member of the family as not mine", () => {
    const { review } = toMyActivityReview({ ...MY_REVIEW_ROW, is_mine: false });

    expect(review?.isMine).toBe(false);
  });
});

describe("toActivityReviewForm", () => {
  it("shows the saved values and photos", () => {
    expect(toActivityReviewForm(FAMILY_REVIEW)).toEqual({
      rating: 4,
      body: "Great",
      photos: [
        { kind: "saved", path: "review-1/a.jpg" },
        { kind: "saved", path: "review-1/b.jpg" },
      ],
    });
  });

  it("shows an empty text when the review has none", () => {
    expect(toActivityReviewForm({ ...FAMILY_REVIEW, body: null }).body).toBe(
      "",
    );
  });

  it("does not change the review", () => {
    const copy = structuredClone(FAMILY_REVIEW);

    toActivityReviewForm(FAMILY_REVIEW);

    expect(FAMILY_REVIEW).toEqual(copy);
  });
});
