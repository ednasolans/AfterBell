import { toActivityReview, type ActivityReviewRow } from "./toActivityReview";

const ROW: ActivityReviewRow = {
  id: "review-1",
  rating: 4,
  body: "Great",
  photo_paths: ["review-1/a.jpg", "review-1/b.jpg"],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-02T10:00:00Z",
  is_mine: true,
  is_my_family: true,
};

describe("toActivityReview", () => {
  it("maps the row without the ownership flags", () => {
    expect(toActivityReview(ROW)).toEqual({
      id: "review-1",
      rating: 4,
      body: "Great",
      photoPaths: ["review-1/a.jpg", "review-1/b.jpg"],
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-02T10:00:00Z",
    });
  });

  it("keeps a review without text", () => {
    expect(toActivityReview({ ...ROW, body: null as never }).body).toBeNull();
  });
});
