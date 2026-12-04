import { tr } from "@/lib/i18n/i18n";
import { formatAmount } from "@/lib/price";

import { clothingSizeLabel, itemTypeLabel } from "./labels";
import { type MarketplaceFilters, type MarketplaceItemType } from "./types";

// Changing the type clears the sizes: each size only exists for one type
// (marketplace_item_size_matches_type)
export function changeTypeFilter(
  filters: MarketplaceFilters,
  type: MarketplaceItemType | null,
): MarketplaceFilters {
  if (type === filters.type) {
    return filters;
  }
  return { ...filters, type, clothingSize: null, shoeSize: null };
}

// How many filters are applied: one per sport, plus the type, the size and
// the price range
export function countMarketplaceFilters(filters: MarketplaceFilters): number {
  const hasSize = filters.clothingSize !== null || filters.shoeSize !== null;
  const hasPrice = filters.priceMin !== null || filters.priceMax !== null;
  return (
    filters.categories.length +
    (filters.type === null ? 0 : 1) +
    (hasSize ? 1 : 0) +
    (hasPrice ? 1 : 0)
  );
}

function describePrice(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) {
    return `${formatAmount(min)}–${formatAmount(max)} €`;
  }
  if (min !== null) {
    return tr("fromAmount", { amount: formatAmount(min) });
  }
  return max === null ? null : tr("upToAmount", { amount: formatAmount(max) });
}

// The applied filters as one line ("Football · Clothing · 8 years · 5–40 €"),
// or null when none is applied
export function describeMarketplaceFilters(
  filters: MarketplaceFilters,
  categoryLabel: (name: string) => string,
): string | null {
  const parts: (string | null)[] = [
    filters.categories.length > 0
      ? filters.categories.map((name) => categoryLabel(name)).join(", ")
      : null,
    filters.type === null ? null : itemTypeLabel(filters.type),
    filters.clothingSize === null
      ? null
      : clothingSizeLabel(filters.clothingSize),
    filters.shoeSize === null
      ? null
      : tr("euShoeSize", { size: filters.shoeSize }),
    describePrice(filters.priceMin, filters.priceMax),
  ];
  const shown = parts.filter((part) => part !== null);
  return shown.length > 0 ? shown.join(" · ") : null;
}

// The values of the slider as filters: an end of the slider means no limit
export function priceRangeToFilters(
  low: number,
  high: number,
  top: number,
): { priceMin: number | null; priceMax: number | null } {
  return {
    priceMin: low <= 0 ? null : low,
    priceMax: high >= top ? null : high,
  };
}

// Moves one thumb of the price slider one step (screen readers), keeping
// 0 <= low <= high <= top
export function nudgePriceRange(
  range: readonly [number, number],
  thumb: 0 | 1,
  delta: 1 | -1,
  top: number,
): [number, number] {
  const [low, high] = range;
  if (thumb === 0) {
    return [Math.min(Math.max(low + delta, 0), high), high];
  }
  return [low, Math.max(Math.min(high + delta, top), low)];
}
