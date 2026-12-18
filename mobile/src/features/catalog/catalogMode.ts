import { type Activity } from "@/lib/activity";

import { type EventFilters, matchesEventFilters } from "./eventFilters";

export type CatalogMode = "activities" | "events";

export function matchesCatalogMode(
  activity: Activity,
  mode: CatalogMode,
  eventFilters?: EventFilters,
): boolean {
  if (mode === "activities") return activity.type !== "event";
  return (
    activity.type === "event" &&
    (!eventFilters || matchesEventFilters(activity, eventFilters))
  );
}
