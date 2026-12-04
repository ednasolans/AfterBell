import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import { type PricePeriod } from "@/lib/price";

// Filters of the activity search (search_activities). The catalog search, the
// AI summary of a search and the map use the same ones. null (or an empty list of
// categories) means the filter is not applied.
export interface SearchFilters {
  // Names of the category catalogue
  categories: string[];
  // Requested ages in years: an activity matches when its age ranges overlap them
  ageMin: number | null;
  ageMax: number | null;
  city: string | null;
  postalCode: string | null;
  // Prices are only compared within one period, so they need pricePeriod
  priceMin: number | null;
  priceMax: number | null;
  pricePeriod: PricePeriod | null;
}

export const NO_SEARCH_FILTERS: SearchFilters = {
  categories: [],
  ageMin: null,
  ageMax: null,
  city: null,
  postalCode: null,
  priceMin: null,
  priceMax: null,
  pricePeriod: null,
};

// The translation of each error that the search functions raise for invalid
// filters (search_activities, activities_in_bbox)
const SEARCH_FILTER_ERROR_KEYS: Readonly<
  Record<string, TranslationKey | undefined>
> = {
  search_unknown_category: "oneOfTheSelectedCategoriesDoesNot",
  search_negative_age: "agesCannotBeNegative",
  search_invalid_age_range: "invalidAgeRange",
  search_negative_price: "pricesCannotBeNegative",
  search_invalid_price_range: "invalidPriceRange",
  search_unknown_price_period: "thePricePeriodIsNotValid",
  search_price_period_required: "chooseAPricePeriodToFilterBy",
};

// The message for the customer of a filter error, in the language of the
// interface, or null when the code is not a filter error
export function searchFilterErrorMessage(code: string): string | null {
  const key = SEARCH_FILTER_ERROR_KEYS[code];
  return key ? tr(key) : null;
}

// Error code when the minimum or maximum is negative, or the minimum is higher
function validateRange(
  min: number | null,
  max: number | null,
  codes: { negative: string; invalid: string },
): string | null {
  if ((min !== null && min < 0) || (max !== null && max < 0)) {
    return codes.negative;
  }
  return min !== null && max !== null && min > max ? codes.invalid : null;
}

export type SearchFilterErrors = { age?: string; price?: string };

// The message for the customer of each invalid range, to show it next to its
// fields. The database checks the same rules, and also that the categories exist.
export function searchFilterErrors(filters: SearchFilters): SearchFilterErrors {
  const errors: SearchFilterErrors = {};
  const ageCode = validateRange(filters.ageMin, filters.ageMax, {
    negative: "search_negative_age",
    invalid: "search_invalid_age_range",
  });
  if (ageCode) {
    errors.age = searchFilterErrorMessage(ageCode) ?? ageCode;
  }
  const hasPrice = filters.priceMin !== null || filters.priceMax !== null;
  const priceCode =
    validateRange(filters.priceMin, filters.priceMax, {
      negative: "search_negative_price",
      invalid: "search_invalid_price_range",
    }) ??
    (hasPrice && filters.pricePeriod === null
      ? "search_price_period_required"
      : null);
  if (priceCode) {
    errors.price = searchFilterErrorMessage(priceCode) ?? priceCode;
  }
  return errors;
}

// null when the filters can be sent, otherwise the message for the customer
export function validateSearchFilters(filters: SearchFilters): string | null {
  const errors = searchFilterErrors(filters);
  return errors.age ?? errors.price ?? null;
}

// Blank text is no filter: sent as undefined, so it is left out of the request
function textFilter(value: string | null): string | undefined {
  const text = value?.trim() ?? "";
  return text === "" ? undefined : text;
}

// The arguments of the filters for the search functions (search_activities,
// count_search_activities, activities_in_bbox). Filters that are not applied
// are undefined, so they are left out. Throws the message for the customer
// when they are not valid.
export function toSearchFilterArgs(filters: SearchFilters) {
  const invalid = validateSearchFilters(filters);
  if (invalid) {
    throw new Error(invalid);
  }
  return {
    p_categories:
      filters.categories.length > 0 ? filters.categories : undefined,
    p_age_min: filters.ageMin ?? undefined,
    p_age_max: filters.ageMax ?? undefined,
    p_city: textFilter(filters.city),
    p_postal_code: textFilter(filters.postalCode),
    p_price_min: filters.priceMin ?? undefined,
    p_price_max: filters.priceMax ?? undefined,
    p_price_period: filters.pricePeriod ?? undefined,
  };
}
