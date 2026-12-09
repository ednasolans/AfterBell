import { type MarketplaceFilters } from "../types";

// Query keys of the marketplace feature. Every key starts with
// "marketplace-items", so invalidating `marketplaceKeys.all` refreshes every
// list and every single item at once.
export const marketplaceKeys = {
  all: ["marketplace-items"] as const,
  mine: () => [...marketplaceKeys.all, "mine"] as const,
  detail: (id: string) => [...marketplaceKeys.all, "detail", id] as const,
  // The item with isMine, for the detail screen. `detail` is the one the edit
  // form reads; they have different shapes, so they cannot share a key
  view: (id: string) => [...marketplaceKeys.all, "view", id] as const,
  search: (query: string, filters: MarketplaceFilters) =>
    [...marketplaceKeys.all, "search", query, filters] as const,
  // The top of the price slider
  maxPrice: () => [...marketplaceKeys.all, "max-price"] as const,
};
