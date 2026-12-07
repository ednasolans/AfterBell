import { type Activity } from "@/lib/activity";
import { type EventType } from "@/lib/eventTypes";

export type EventFilters = {
  types: EventType[];
  from: string | null;
  until: string | null;
};

export const NO_EVENT_FILTERS: EventFilters = {
  types: [],
  from: null,
  until: null,
};

export function matchesEventFilters(
  activity: Activity,
  { types, from, until }: EventFilters,
): boolean {
  if (
    types.length &&
    (!activity.eventType || !types.includes(activity.eventType))
  )
    return false;
  if (from && until && from > until) return false;
  if (from && (!activity.endDate || activity.endDate < from)) return false;
  return !until || (activity.startDate !== null && activity.startDate <= until);
}
