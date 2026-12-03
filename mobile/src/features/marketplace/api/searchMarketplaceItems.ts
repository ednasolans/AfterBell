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

// The message for each error that search_marketplace_items raises, except
// the two about the text length: they are translated (searchErrorMessage)
export const MARKETPLACE_SEARCH_ERROR_MESSAGES: Record<string, string> = {
  search_unknown_category: "One of the selected sports does not exist.",
  search_unknown_item_type: "The item type is not valid.",
  search_unknown_clothing_size: "The clothing size is not valid.",
  search_invalid_shoe_size: `The shoe size must be from ${SHOE_SIZE_MIN} to ${SHOE_SIZE_MAX}.`,
  search_negative_price: "Prices cannot be negative.",
  search_invalid_price_range:
    "The minimum price cannot be higher than the maximum price.",
};

function searchErrorMessage(code: string): string {
  if (code === "search_query_too_short") return searchTooShortMessage();
  if (code === "search_query_too_long") return searchTooLongMessage();
  return MARKETPLACE_SEARCH_ERROR_MESSAGES[code] ?? code;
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
    throw new Error(searchErrorMessage(error.message));
  }
  return data.map((row) => toMarketplaceItem(row));
}
