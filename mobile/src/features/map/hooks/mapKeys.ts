import { type SearchFilters } from "@/lib/searchFilters";

import { type MapBounds } from "../types";

// Query keys of the map, defined once so every hook uses the same ones
export const mapKeys = {
  all: ["map"] as const,
  // The phone is asked once per session: the permission dialog is not
  // shown again every time the tab opens
  startRegion: () => [...mapKeys.all, "start-region"] as const,
  area: (bounds: MapBounds, filters: SearchFilters) =>
    [...mapKeys.all, "area", bounds, filters] as const,
};
