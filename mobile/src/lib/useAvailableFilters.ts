import { useQuery } from "@tanstack/react-query";

import { fetchAvailableFilters } from "./availableFilters";

// Root key of its own: the values of the filter panel do not belong to one
// feature (the catalog search and the map use them)
export const availableFiltersKey = ["available-filters"] as const;

export function useAvailableFilters() {
  return useQuery({
    queryKey: availableFiltersKey,
    queryFn: fetchAvailableFilters,
  });
}
