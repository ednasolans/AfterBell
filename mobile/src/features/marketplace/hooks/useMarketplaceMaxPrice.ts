import { useQuery } from "@tanstack/react-query";

import { fetchMarketplaceMaxPrice } from "../api/fetchMarketplaceMaxPrice";
import { marketplaceKeys } from "./marketplaceKeys";

export function useMarketplaceMaxPrice() {
  return useQuery({
    queryKey: marketplaceKeys.maxPrice(),
    queryFn: fetchMarketplaceMaxPrice,
  });
}
