import { useTranslation } from "react-i18next";

import {
  EVENT_TYPE_LABEL_KEYS,
  EVENT_TYPES,
  type EventType,
} from "@/lib/eventTypes";

import { type Shortcut, ShortcutRow } from "./ShortcutRow";

const EVENT_TYPE_ICONS: Record<EventType, Shortcut["icon"]> = {
  sport: "trophy-outline",
  cultural: "color-palette-outline",
  leisure: "happy-outline",
  gastronomy: "restaurant-outline",
};

type EventTypeShortcutsProps = {
  selected: readonly EventType[];
  onToggle: (type: EventType) => void;
};

// The event types as pills, in place of the categories while Events is open
export function EventTypeShortcuts({
  selected,
  onToggle,
}: Readonly<EventTypeShortcutsProps>) {
  const { t } = useTranslation();
  const options = EVENT_TYPES.map((value) => ({
    value,
    label: t(EVENT_TYPE_LABEL_KEYS[value]),
    icon: EVENT_TYPE_ICONS[value],
  }));

  return (
    <ShortcutRow
      options={options}
      fill
      selected={selected}
      onToggle={(value) => onToggle(value as EventType)}
    />
  );
}
