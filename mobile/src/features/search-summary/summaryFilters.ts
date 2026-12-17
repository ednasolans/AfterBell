import { categoryLabel } from "@/lib/activityCategories";
import { activeFilterChips } from "@/lib/filterChips";

import { type SearchSummaryFilters } from "./types";

// The filters a summary was written for, as the customer chose them:
// "“swimming”", "Football", "7-9 years", "Lleida", "25001"... (#262)
export function summaryFilterLabels(
  filters: SearchSummaryFilters,
  labelCategory: (name: string) => string = categoryLabel,
): string[] {
  const labels: string[] = [];
  const query = filters.query?.trim();
  if (query) {
    labels.push(`“${query}”`);
  }
  labels.push(
    ...activeFilterChips(filters, labelCategory).map((chip) => chip.label),
  );
  // The chips of the search do not include the postal code
  if (filters.postalCode) {
    labels.push(filters.postalCode);
  }
  return labels;
}
