import { tr } from "@/lib/i18n/i18n";
import { categoryLabel } from "@/lib/activityCategories";
import {
  formatAmount,
  formatPrice,
  PRICE_PERIOD_LABEL_KEYS,
  type PricePeriod,
} from "@/lib/price";
import { type SearchFilters } from "@/lib/searchFilters";

// One active filter shown above the results. `remove` returns the filters
// without it.
export type FilterChip = {
  key: string;
  label: string;
  remove: (filters: SearchFilters) => SearchFilters;
};

function ageLabel(min: number | null, max: number | null): string {
  if (min !== null && max !== null) {
    return min === max
      ? tr("ageAge", { age: min })
      : tr("agesMinMax", { min, max });
  }
  return min === null
    ? tr("upToMaxYears", { max })
    : tr("fromMinYears", { min });
}

function priceLabel(
  min: number | null,
  max: number | null,
  period: PricePeriod,
): string {
  if (min !== null && max !== null) {
    return `${formatAmount(min)}–${formatPrice(max, period)}`;
  }
  if (min !== null) {
    return tr("fromPrice", { price: formatPrice(min, period) });
  }
  if (max !== null) {
    return tr("upToPrice", { price: formatPrice(max, period) });
  }
  return tr("pricedPeriod", {
    period: tr(PRICE_PERIOD_LABEL_KEYS[period]).toLowerCase(),
  });
}

// The active filters, in the order of the panel: one chip per category, then
// age, city and price
export function activeFilterChips(
  filters: SearchFilters,
  labelCategory = categoryLabel,
): FilterChip[] {
  const chips: FilterChip[] = filters.categories.map((name) => ({
    key: `category-${name}`,
    label: labelCategory(name),
    remove: (current) => ({
      ...current,
      categories: current.categories.filter((category) => category !== name),
    }),
  }));
  if (filters.ageMin !== null || filters.ageMax !== null) {
    chips.push({
      key: "age",
      label: ageLabel(filters.ageMin, filters.ageMax),
      remove: (current) => ({ ...current, ageMin: null, ageMax: null }),
    });
  }
  if (filters.city !== null) {
    chips.push({
      key: "city",
      label: filters.city,
      remove: (current) => ({ ...current, city: null }),
    });
  }
  // Prices always come with a period (validateSearchFilters)
  if (filters.pricePeriod !== null) {
    chips.push({
      key: "price",
      label: priceLabel(
        filters.priceMin,
        filters.priceMax,
        filters.pricePeriod,
      ),
      remove: (current) => ({
        ...current,
        priceMin: null,
        priceMax: null,
        pricePeriod: null,
      }),
    });
  }
  return chips;
}
