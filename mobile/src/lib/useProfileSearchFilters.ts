import { useState } from "react";

import { type AgeBounds } from "@/lib/ages";
import { NO_SEARCH_FILTERS, type SearchFilters } from "@/lib/searchFilters";

// The filters of a search that follows the family profile being explored:
// each time the profile changes, its ages become the age filter. The customer
// can still change or remove it.
export function useProfileSearchFilters(profileAges: AgeBounds | null) {
  const [filters, setFilters] = useState<SearchFilters>(NO_SEARCH_FILTERS);

  // Applies the ages of a new profile during the render (no effect needed):
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const ageKey = profileAges
    ? `${profileAges.ageMin}-${profileAges.ageMax}`
    : null;
  const [appliedAgeKey, setAppliedAgeKey] = useState<string | null>(null);
  if (ageKey !== appliedAgeKey) {
    setAppliedAgeKey(ageKey);
    if (profileAges) {
      setFilters((current) => ({
        ...current,
        ageMin: profileAges.ageMin,
        ageMax: profileAges.ageMax,
      }));
    }
  }

  return [filters, setFilters] as const;
}
