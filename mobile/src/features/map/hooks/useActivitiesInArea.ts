import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { fetchActivitiesInArea } from "../api/mapApi";
import { type MapBounds } from "../types";
import { mapKeys } from "./mapKeys";

// The markers of the visible area. While the markers of a new area load, the
// ones of the previous area stay, so they do not blink when the map moves.
export function useActivitiesInArea(bounds: MapBounds) {
  return useQuery({
    queryKey: mapKeys.area(bounds),
    queryFn: () => fetchActivitiesInArea(bounds),
    placeholderData: keepPreviousData,
  });
}
