import {
  SEARCH_MAX_LENGTH,
  searchTooLongMessage,
  searchTooShortMessage,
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
    expect(validateSearchQuery(" a ")).toBe(searchTooShortMessage());
  });

  it("accepts two characters", () => {
    expect(validateSearchQuery("ab")).toBeNull();
  });

  it("accepts the maximum length and rejects one more", () => {
    expect(validateSearchQuery("a".repeat(SEARCH_MAX_LENGTH))).toBeNull();
    expect(validateSearchQuery("a".repeat(SEARCH_MAX_LENGTH + 1))).toBe(
      searchTooLongMessage(),
    );
  });
});
