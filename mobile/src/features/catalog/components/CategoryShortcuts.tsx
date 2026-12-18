import { activityIcon } from "@/lib/activityVisuals";
import { useAvailableFilters } from "@/lib/useAvailableFilters";
import { useCategoryLabels } from "@/lib/useCategoryLabels";

import { ShortcutRow } from "./ShortcutRow";

type CategoryShortcutsProps = {
  // Categories of the filters now
  selected: readonly string[];
  // Adds the category to the filters, or removes it if it was there
  onToggle: (category: string) => void;
};

// A row of categories under the search bar, a shortcut to the category filter
export function CategoryShortcuts({
  selected,
  onToggle,
}: Readonly<CategoryShortcutsProps>) {
  const { options: categoryOptions } = useCategoryLabels();
  const available = useAvailableFilters();
  const options = categoryOptions(
    available.data?.categories.map((name) => ({ name })),
  ).map(({ value, label }) => ({ value, label, icon: activityIcon(value) }));

  return (
    <ShortcutRow options={options} selected={selected} onToggle={onToggle} />
  );
}
