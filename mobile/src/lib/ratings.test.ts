import { formatRating } from "./ratings";

describe("formatRating", () => {
  it.each([
    [4.3, "4,3"],
    [4, "4,0"],
    [5, "5,0"],
    [1, "1,0"],
    [3.25, "3,3"],
  ])("formats %d as %s", (rating, expected) => {
    expect(formatRating(rating)).toBe(expected);
  });
});
