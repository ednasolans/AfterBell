import { type MapBounds } from "../types";

// Query keys of the map, defined once so every hook uses the same ones
export const mapKeys = {
  all: ["map"] as const,
  // The phone is asked once per session: the permission dialog is not
  // shown again every time the tab opens
  startRegion: () => [...mapKeys.all, "start-region"] as const,
  area: (bounds: MapBounds) => [...mapKeys.all, "area", bounds] as const,
};
