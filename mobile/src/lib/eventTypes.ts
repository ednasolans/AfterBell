export const EVENT_TYPES = [
  "sport",
  "cultural",
  "leisure",
  "gastronomy",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const LABELS: Record<EventType, string> = {
  sport: "Sport",
  cultural: "Cultural",
  leisure: "Leisure",
  gastronomy: "Gastronomy",
};

export const EVENT_TYPE_OPTIONS = EVENT_TYPES.map((value) => ({
  value,
  label: LABELS[value],
}));
