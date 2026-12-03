import { type Language } from "@/lib/i18n/language";

import { normalizeSummaryFilters, type SearchSummaryFilters } from "../types";

// One cache entry per search and language: "Swimming " and "swimming" share the summary
export const searchSummaryKeys = {
  all: ["search-summary"] as const,
  forFilters: (filters: SearchSummaryFilters, locale: Language) =>
    [
      ...searchSummaryKeys.all,
      normalizeSummaryFilters(filters),
      locale,
    ] as const,
};
