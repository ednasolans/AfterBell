import { type Coordinates } from "@/lib/location";

import { type MapBounds } from "./types";

// What react-native-maps calls a region: the centre and the size of the
// visible area, in degrees
export interface MapRegion extends Coordinates {
  latitudeDelta: number;
  longitudeDelta: number;
}

// About 5 km around the centre: the activities of the town and the nearby ones
export const NEARBY_DELTA = 0.05;

// When the location of the phone cannot be read: Barcelona and its area
export const DEFAULT_REGION: MapRegion = {
  latitude: 41.3874,
  longitude: 2.1686,
  latitudeDelta: 0.2,
  longitudeDelta: 0.2,
};

// Corners rounded to 0.001° (about 100 m). Moving the map a few pixels gives
// the same corners, so it uses the cached markers instead of a new request.
const BOUNDS_STEP = 1000;
const FLOAT_MARGIN = 1e-6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function regionAround(coordinates: Coordinates): MapRegion {
  return {
    ...coordinates,
    latitudeDelta: NEARBY_DELTA,
    longitudeDelta: NEARBY_DELTA,
  };
}

// The corners of a region for activities_in_bbox. They are rounded outwards,
// so the area is never smaller than the screen, and kept inside the valid
// ranges: zoomed out, the region can be bigger than the world.
export function regionToBounds(region: MapRegion): MapBounds {
  const halfLatitude = region.latitudeDelta / 2;
  const halfLongitude = region.longitudeDelta / 2;
  // The small margin keeps float errors (0.6 - 0.2 = 0.39999…) from moving
  // a corner one step
  const down = (value: number) =>
    Math.floor(value * BOUNDS_STEP + FLOAT_MARGIN) / BOUNDS_STEP;
  const up = (value: number) =>
    Math.ceil(value * BOUNDS_STEP - FLOAT_MARGIN) / BOUNDS_STEP;
  return {
    minLongitude: clamp(down(region.longitude - halfLongitude), -180, 180),
    minLatitude: clamp(down(region.latitude - halfLatitude), -90, 90),
    maxLongitude: clamp(up(region.longitude + halfLongitude), -180, 180),
    maxLatitude: clamp(up(region.latitude + halfLatitude), -90, 90),
  };
}
