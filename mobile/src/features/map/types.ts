import { type ActivityType } from "@/lib/activityTypes";
import { type TranslationKey } from "@/lib/i18n/i18n";
import { type Coordinates } from "@/lib/location";
import { type PricePeriod } from "@/lib/price";

// What a point of the map has inside: only activities (whole_year and
// temporary), only events, or both. Each one has its own colour.
export const MAP_MIXES = ["activities", "events", "mixed"] as const;
export type MapMix = (typeof MAP_MIXES)[number];

export const MAP_MIX_LABEL_KEYS: Record<MapMix, TranslationKey> = {
  activities: "mapLegendActivities",
  events: "mapLegendEvents",
  mixed: "mapLegendMixed",
};

// The corners of the visible area of the map: south-west and north-east
export interface MapBounds {
  minLongitude: number;
  minLatitude: number;
  maxLongitude: number;
  maxLatitude: number;
}

// One marker: an activity or event with the location of its address
export interface MapActivity {
  id: string;
  title: string;
  type: ActivityType;
  category: string;
  startDate: string | null;
  endDate: string | null;
  price: number;
  pricePeriod: PricePeriod;
  photoPath: string | null;
  coordinates: Coordinates;
}

// The markers of an area. totalCount also counts the ones left out by the
// limit, so the map can ask to zoom in.
export interface MapArea {
  activities: MapActivity[];
  totalCount: number;
}
