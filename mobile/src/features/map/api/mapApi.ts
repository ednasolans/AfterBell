import { type ActivityType } from "@/lib/activityTypes";
import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import { type Database } from "@/lib/database.types";
import { type PricePeriod } from "@/lib/price";
import {
  NO_SEARCH_FILTERS,
  searchFilterErrorMessage,
  type SearchFilters,
  toSearchFilterArgs,
} from "@/lib/searchFilters";
import { supabase } from "@/lib/supabase";

import { type MapActivity, type MapArea, type MapBounds } from "../types";

type AreaRow =
  Database["public"]["Functions"]["activities_in_bbox"]["Returns"][number];

const MAP_ERROR_KEYS: Readonly<Record<string, TranslationKey | undefined>> = {
  map_invalid_bounds: "mapInvalidBounds",
  map_unknown_type: "mapUnknownType",
};

// The message, in the language of the interface, for each error that
// activities_in_bbox raises. The filters raise the same errors as the search;
// any other failure (e.g. no connection) gets a general message.
export function mapErrorMessage(code: string): string {
  const key = MAP_ERROR_KEYS[code];
  if (key) {
    return tr(key);
  }
  return searchFilterErrorMessage(code) ?? tr("mapLoadError");
}

// whole_year activities have no dates and many activities have no photo:
// the generated types do not say so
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
    photoPath: (row.photo_path as string | null) ?? null,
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
    throw new Error(mapErrorMessage(error.message));
  }
  return {
    activities: data.map(toMapActivity),
    // Every row has the same total; an empty area has no rows
    totalCount: data[0]?.total_count ?? 0,
  };
}
