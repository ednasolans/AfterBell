import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import {
  searchTooLongMessage,
  searchTooShortMessage,
  trimSearchQuery,
  validateSearchQuery,
} from "@/lib/searchText";
import { supabase } from "@/lib/supabase";

import { type MarketplaceFilters, type MarketplaceItem } from "../types";
import { SHOE_SIZE_MAX, SHOE_SIZE_MIN } from "../validation";
import { toMarketplaceItem } from "./toMarketplaceItem";

// The app shows one page: pagination is pending (docs/features/marketplace.md)
export const MARKETPLACE_SEARCH_LIMIT = 50;

// The translation of each error that search_marketplace_items raises, except
// the ones about the text length and the shoe size, which have parameters
const ERROR_KEYS: Readonly<Record<string, TranslationKey | undefined>> = {
  search_unknown_category: "oneOfTheSelectedSportsDoesNotExist",
  search_unknown_item_type: "theItemTypeIsNotValid",
  search_unknown_clothing_size: "theClothingSizeIsNotValid",
  search_negative_price: "pricesCannotBeNegative",
  search_invalid_price_range: "invalidPriceRange",
};

export function marketplaceSearchErrorMessage(code: string): string {
  if (code === "search_query_too_short") return searchTooShortMessage();
  if (code === "search_query_too_long") return searchTooLongMessage();
  if (code === "search_invalid_shoe_size") {
    return tr("shoeSizeMustBeFromTo", {
      min: SHOE_SIZE_MIN,
      max: SHOE_SIZE_MAX,
    });
  }
  const key = ERROR_KEYS[code];
  return key ? tr(key) : code;
}

// Published items that match the text and every filter, newest first
export async function searchMarketplaceItems(
  query: string,
  filters: MarketplaceFilters,
): Promise<MarketplaceItem[]> {
  const invalid = validateSearchQuery(query);
  if (invalid) {
    throw new Error(invalid);
  }
  const { data, error } = await supabase.rpc("search_marketplace_items", {
    p_query: trimSearchQuery(query),
    p_categories:
      filters.categories.length > 0 ? filters.categories : undefined,
    p_type: filters.type ?? undefined,
    p_clothing_size: filters.clothingSize ?? undefined,
    p_shoe_size: filters.shoeSize ?? undefined,
    p_price_min: filters.priceMin ?? undefined,
    p_price_max: filters.priceMax ?? undefined,
    p_limit: MARKETPLACE_SEARCH_LIMIT,
  });
  if (error) {
    throw new Error(marketplaceSearchErrorMessage(error.message));
  }
  return data.map((row) => toMarketplaceItem(row));
}
