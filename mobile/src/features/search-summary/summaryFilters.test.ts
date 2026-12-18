import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";

import { summaryFilterLabels } from "./summaryFilters";
import { type SearchSummaryFilters } from "./types";

const NONE: SearchSummaryFilters = { ...NO_SEARCH_FILTERS, query: null };

describe("summaryFilterLabels", () => {
  it("is empty without a search text or filters", () => {
    expect(summaryFilterLabels(NONE)).toEqual([]);
  });

  it("lists the search text, the filters and the postal code in order", () => {
    expect(
      summaryFilterLabels(
        {
          ...NONE,
          query: " swimming ",
          categories: ["swimming"],
          ageMin: 7,
          ageMax: 9,
          city: "Lleida",
          postalCode: "25001",
          priceMax: 50,
          pricePeriod: "per_month",
        },
        (name) => `[${name}]`,
      ),
    ).toEqual([
      "“swimming”",
      "[swimming]",
      "Ages 7–9",
      "Lleida",
      "Up to 50 € per month",
      "25001",
    ]);
  });

  it("leaves out a blank search text", () => {
    expect(summaryFilterLabels({ ...NONE, query: "  " })).toEqual([]);
  });

  it("does not change the filters", () => {
    const filters = { ...NONE, categories: ["chess"] };
    summaryFilterLabels(filters);
    expect(filters).toEqual({ ...NONE, categories: ["chess"] });
  });
});
