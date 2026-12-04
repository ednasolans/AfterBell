import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { NO_SEARCH_FILTERS, type SearchFilters } from "@/lib/searchFilters";

import { fetchActivitiesInArea } from "../api/mapApi";
import { type MapBounds } from "../types";
import { mapKeys } from "./mapKeys";

// The markers of the visible area that match the filters. While the markers
// of a new area load, the ones of the previous area stay, so they do not
// blink when the map moves.
export function useActivitiesInArea(
  bounds: MapBounds,
  filters: SearchFilters = NO_SEARCH_FILTERS,
) {
  return useQuery({
    queryKey: mapKeys.area(bounds, filters),
    queryFn: () => fetchActivitiesInArea(bounds, filters),
    placeholderData: keepPreviousData,
  });
}
