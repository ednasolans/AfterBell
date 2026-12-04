import { useQuery } from "@tanstack/react-query";

import { fetchMarketplaceItem } from "../api/fetchMarketplaceItem";
import { marketplaceKeys } from "./marketplaceKeys";

export function useMarketplaceItem(id: string) {
  return useQuery({
    queryKey: marketplaceKeys.detail(id),
    queryFn: () => fetchMarketplaceItem(id),
  });
}
