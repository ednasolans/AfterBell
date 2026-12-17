import { useState } from "react";

import { FilterPanel } from "@/components/filters/FilterPanel";
import { type SearchFilters } from "@/lib/searchFilters";

import { type EventFilters } from "../eventFilters";
import { EventFilterFields } from "./EventFilterFields";

type CatalogFilterPanelProps = {
  filters: SearchFilters;
  // The event dates are only part of the panel while Events is open
  eventFilters: EventFilters | null;
  onApply: (filters: SearchFilters, eventFilters: EventFilters | null) => void;
  onClose: () => void;
};

// The filter panel of the catalogue. The event dates are a draft that, like
// the other filters, only changes the results when "Apply filters" is pressed.
export function CatalogFilterPanel({
  filters,
  eventFilters,
  onApply,
  onClose,
}: Readonly<CatalogFilterPanelProps>) {
  const [draft, setDraft] = useState(eventFilters);

  return (
    <FilterPanel
      filters={filters}
      onApply={(applied) => onApply(applied, draft)}
      onClose={onClose}
      onReset={() =>
        setDraft((current) =>
          current ? { ...current, from: null, until: null } : null,
        )
      }
    >
      {draft ? <EventFilterFields filters={draft} onChange={setDraft} /> : null}
    </FilterPanel>
  );
}
