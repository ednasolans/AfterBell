import {
  NO_SEARCH_FILTERS,
  searchFilterErrorMessage,
  type SearchFilters,
  searchFilterErrors,
  toSearchFilterArgs,
  validateSearchFilters,
} from "./searchFilters";

describe("validateSearchFilters", () => {
  const VALID: SearchFilters = {
    categories: ["music"],
    ageMin: 6,
    ageMax: 9,
    city: "Lleida",
    postalCode: "25001",
    priceMin: 10,
    priceMax: 50,
    pricePeriod: "per_month",
  };

  it("accepts valid filters and no filters at all", () => {
    expect(validateSearchFilters(VALID)).toBeNull();
    expect(validateSearchFilters(NO_SEARCH_FILTERS)).toBeNull();
  });

  it.each([
    ["a negative minimum age", { ageMin: -1 }, "search_negative_age"],
    ["a negative maximum age", { ageMax: -1 }, "search_negative_age"],
    [
      "a minimum age above the maximum",
      { ageMin: 10, ageMax: 9 },
      "search_invalid_age_range",
    ],
    ["a negative minimum price", { priceMin: -0.01 }, "search_negative_price"],
    ["a negative maximum price", { priceMax: -1 }, "search_negative_price"],
    [
      "a minimum price above the maximum",
      { priceMin: 50.01, priceMax: 50 },
      "search_invalid_price_range",
    ],
    [
      "a minimum price without period",
      { pricePeriod: null, priceMax: null },
      "search_price_period_required",
    ],
    [
      "a maximum price without period",
      { pricePeriod: null, priceMin: null },
      "search_price_period_required",
    ],
  ])("rejects %s", (_name, change, code) => {
    expect(validateSearchFilters({ ...VALID, ...change })).toBe(
      searchFilterErrorMessage(code),
    );
  });

  it("accepts the same minimum and maximum, and zero", () => {
    expect(
      validateSearchFilters({
        ...VALID,
        ageMin: 0,
        ageMax: 0,
        priceMin: 0,
        priceMax: 0,
      }),
    ).toBeNull();
  });

  it("accepts only a minimum or only a maximum", () => {
    expect(
      validateSearchFilters({ ...VALID, ageMax: null, priceMax: null }),
    ).toBeNull();
    expect(
      validateSearchFilters({ ...VALID, ageMin: null, priceMin: null }),
    ).toBeNull();
  });

  it("accepts a period without prices", () => {
    expect(
      validateSearchFilters({ ...NO_SEARCH_FILTERS, pricePeriod: "per_hour" }),
    ).toBeNull();
  });

  it("does not change the filters", () => {
    const filters = { ...VALID, categories: [...VALID.categories] };
    validateSearchFilters(filters);
    expect(filters).toEqual(VALID);
  });

  it("reports the age error first when both ranges are wrong", () => {
    expect(
      validateSearchFilters({ ...VALID, ageMin: 10, ageMax: 9, priceMin: -1 }),
    ).toBe(searchFilterErrorMessage("search_invalid_age_range"));
  });
});

describe("searchFilterErrors", () => {
  it("has no errors for no filters", () => {
    expect(searchFilterErrors(NO_SEARCH_FILTERS)).toEqual({});
  });

  it("gives the error of each range to its own field", () => {
    expect(
      searchFilterErrors({
        ...NO_SEARCH_FILTERS,
        ageMin: 10,
        ageMax: 9,
        priceMax: 5,
      }),
    ).toEqual({
      age: searchFilterErrorMessage("search_invalid_age_range"),
      price: searchFilterErrorMessage("search_price_period_required"),
    });
  });

  it("prefers the range error to the missing period", () => {
    expect(
      searchFilterErrors({ ...NO_SEARCH_FILTERS, priceMin: 9, priceMax: 5 }),
    ).toEqual({
      price: searchFilterErrorMessage("search_invalid_price_range"),
    });
  });
});

describe("toSearchFilterArgs", () => {
  it("leaves out the filters that are not applied", () => {
    expect(toSearchFilterArgs(NO_SEARCH_FILTERS)).toEqual({
      p_categories: undefined,
      p_age_min: undefined,
      p_age_max: undefined,
      p_city: undefined,
      p_postal_code: undefined,
      p_price_min: undefined,
      p_price_max: undefined,
      p_price_period: undefined,
    });
  });

  it("sends every applied filter, with the text trimmed", () => {
    expect(
      toSearchFilterArgs({
        categories: ["music"],
        ageMin: 0,
        ageMax: 9,
        city: "  Lleida ",
        postalCode: " 25001",
        priceMin: 0,
        priceMax: 50,
        pricePeriod: "per_month",
      }),
    ).toEqual({
      p_categories: ["music"],
      p_age_min: 0,
      p_age_max: 9,
      p_city: "Lleida",
      p_postal_code: "25001",
      p_price_min: 0,
      p_price_max: 50,
      p_price_period: "per_month",
    });
  });

  it("leaves out a blank city or postal code", () => {
    const args = toSearchFilterArgs({
      ...NO_SEARCH_FILTERS,
      city: "   ",
      postalCode: "",
    });
    expect(args.p_city).toBeUndefined();
    expect(args.p_postal_code).toBeUndefined();
  });

  it("throws the message for the customer when the filters are not valid", () => {
    expect(() =>
      toSearchFilterArgs({ ...NO_SEARCH_FILTERS, ageMin: 10, ageMax: 9 }),
    ).toThrow(searchFilterErrorMessage("search_invalid_age_range") ?? "");
  });
});

describe("searchFilterErrorMessage", () => {
  it("translates a filter error", () => {
    expect(searchFilterErrorMessage("search_negative_age")).toEqual(
      expect.any(String),
    );
    expect(searchFilterErrorMessage("search_negative_age")).not.toBe(
      "search_negative_age",
    );
  });

  it("is null for a code that is not a filter error", () => {
    expect(searchFilterErrorMessage("search_query_too_short")).toBeNull();
  });
});
