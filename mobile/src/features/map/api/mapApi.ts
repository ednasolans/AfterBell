import { type ActivityType } from "@/lib/activityTypes";
import { type Database } from "@/lib/database.types";
import { type PricePeriod } from "@/lib/price";
import {
  NO_SEARCH_FILTERS,
  SEARCH_FILTER_ERROR_MESSAGES,
  type SearchFilters,
  toSearchFilterArgs,
} from "@/lib/searchFilters";
import { supabase } from "@/lib/supabase";

import { type MapActivity, type MapArea, type MapBounds } from "../types";

type AreaRow =
  Database["public"]["Functions"]["activities_in_bbox"]["Returns"][number];

export const MAP_LOAD_ERROR = "The activities of the map could not be loaded.";

// The message for each error that activities_in_bbox raises. The filters
// raise the same errors as the search.
export const MAP_ERROR_MESSAGES: Record<string, string> = {
  ...SEARCH_FILTER_ERROR_MESSAGES,
  map_invalid_bounds: "The visible area of the map is not valid.",
  map_unknown_type: "One of the selected types does not exist.",
};

// whole_year activities have no dates: the generated types do not say so
function toMapActivity(row: AreaRow): MapActivity {
  return {
    id: row.id,
    title: row.title,
    type: row.type as ActivityType,
    category: row.category,
    startDate: row.start_date ?? null,
    endDate: row.end_date ?? null,
    price: row.price,
    pricePeriod: row.price_period as PricePeriod,
    coordinates: { latitude: row.latitude, longitude: row.longitude },
  };
}

// The published activities and events that have not finished in the visible
// area and match the filters, the ones closest to the centre first. Throws the
// message for the customer when the filters are not valid.
export async function fetchActivitiesInArea(
  bounds: MapBounds,
  filters: SearchFilters = NO_SEARCH_FILTERS,
): Promise<MapArea> {
  const { data, error } = await supabase.rpc("activities_in_bbox", {
    ...toSearchFilterArgs(filters),
    p_min_lng: bounds.minLongitude,
    p_min_lat: bounds.minLatitude,
    p_max_lng: bounds.maxLongitude,
    p_max_lat: bounds.maxLatitude,
  });
  if (error) {
    throw new Error(MAP_ERROR_MESSAGES[error.message] ?? MAP_LOAD_ERROR);
  }
  return {
    activities: data.map(toMapActivity),
    // Every row has the same total; an empty area has no rows
    totalCount: data[0]?.total_count ?? 0,
  };
}
