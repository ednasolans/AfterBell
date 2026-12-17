import { type SearchFilters } from "@/lib/searchFilters";

// Filters sent to the summarize-search Edge Function. They are the same
// filters as the search, so the function can run the same search again.
export type SearchSummaryFilters = SearchFilters & {
  query: string | null;
};

// READY: there is a summary, written from activityCount results (null if the
// function did not say). The other statuses show a message instead (#262).
export type SearchSummaryResult =
  | { status: "READY"; summary: string; activityCount: number | null }
  | { status: "NO_RESULTS" | "UNAVAILABLE" | "RATE_LIMITED" };

// Same search -> same filters: no case, no extra spaces, empty text is null
export function normalizeSummaryFilters(
  filters: SearchSummaryFilters,
): SearchSummaryFilters {
  const text = (value: string | null) => {
    const clean = value?.trim().replace(/\s+/g, " ").toLowerCase() ?? "";
    return clean === "" ? null : clean;
  };
  return {
    ...filters,
    query: text(filters.query),
    city: text(filters.city),
    postalCode: text(filters.postalCode),
  };
}
