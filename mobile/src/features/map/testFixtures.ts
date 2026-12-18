import { type MapActivity, type MapBounds } from "./types";

// Shared by the tests of the map; spread them to change only what a test needs

export const BOUNDS: MapBounds = {
  minLongitude: 0.5,
  minLatitude: 41.5,
  maxLongitude: 0.7,
  maxLatitude: 41.7,
};

export const MAP_ACTIVITY: MapActivity = {
  id: "activity-1",
  title: "Swimming for kids",
  type: "whole_year",
  category: "swimming",
  startDate: null,
  endDate: null,
  price: 30,
  pricePeriod: "per_month",
  photoPath: null,
  coordinates: { latitude: 41.61, longitude: 0.62 },
};

export const MAP_EVENT: MapActivity = {
  ...MAP_ACTIVITY,
  id: "event-1",
  title: "Christmas concert",
  type: "event",
  category: "music",
  startDate: "2026-12-20",
  endDate: "2026-12-20",
  price: 5,
  pricePeriod: "per_day",
  photoPath: null,
  coordinates: { latitude: 41.62, longitude: 0.63 },
};
