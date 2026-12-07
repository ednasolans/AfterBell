import { type Activity } from "@/lib/activity";

export type CatalogMode = "activities" | "events";

export function matchesCatalogMode(
  activity: Activity,
  mode: CatalogMode,
): boolean {
  return (activity.type === "event") === (mode === "events");
}
