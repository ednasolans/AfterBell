import { useQuery } from "@tanstack/react-query";

import { fetchMarketplaceItemDetail } from "../api/fetchMarketplaceItemDetail";
import { marketplaceKeys } from "./marketplaceKeys";

export function useMarketplaceItemDetail(id: string) {
  return useQuery({
    queryKey: marketplaceKeys.view(id),
    queryFn: () => fetchMarketplaceItemDetail(id),
  });
}
