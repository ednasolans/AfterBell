import {
  SEARCH_MAX_LENGTH,
  SEARCH_TOO_LONG_MESSAGE,
  SEARCH_TOO_SHORT_MESSAGE,
  trimSearchQuery,
  validateSearchQuery,
} from "./searchText";

describe("trimSearchQuery", () => {
  it("removes the spaces at both ends only", () => {
    expect(trimSearchQuery("  futbol  nens ")).toBe("futbol  nens");
  });
});

describe("validateSearchQuery", () => {
  it("accepts an empty text (no text filter)", () => {
    expect(validateSearchQuery("   ")).toBeNull();
  });

  it("rejects one character, even with spaces around", () => {
    expect(validateSearchQuery(" a ")).toBe(SEARCH_TOO_SHORT_MESSAGE);
  });

  it("accepts two characters", () => {
    expect(validateSearchQuery("ab")).toBeNull();
  });

  it("accepts the maximum length and rejects one more", () => {
    expect(validateSearchQuery("a".repeat(SEARCH_MAX_LENGTH))).toBeNull();
    expect(validateSearchQuery("a".repeat(SEARCH_MAX_LENGTH + 1))).toBe(
      SEARCH_TOO_LONG_MESSAGE,
    );
  });
});
