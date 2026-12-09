import { useQuery } from "@tanstack/react-query";

import { searchMarketplaceItems } from "../api/searchMarketplaceItems";
import { type MarketplaceFilters } from "../types";
import { marketplaceKeys } from "./marketplaceKeys";

export function useSearchMarketplaceItems(
  query: string,
  filters: MarketplaceFilters,
) {
  return useQuery({
    queryKey: marketplaceKeys.search(query, filters),
    queryFn: () => searchMarketplaceItems(query, filters),
  });
}
