import { type ActivityType } from "@/lib/activityTypes";
import { type Coordinates } from "@/lib/location";
import { type PricePeriod } from "@/lib/price";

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
  coordinates: Coordinates;
}

// The markers of an area. totalCount also counts the ones left out by the
// limit, so the map can ask to zoom in.
export interface MapArea {
  activities: MapActivity[];
  totalCount: number;
}
