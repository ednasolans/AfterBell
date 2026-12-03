import { useQuery } from "@tanstack/react-query";

import { fetchMyMarketplaceItems } from "../api/fetchMyMarketplaceItems";
import { marketplaceKeys } from "./marketplaceKeys";

export function useMyMarketplaceItems() {
  return useQuery({
    queryKey: marketplaceKeys.mine(),
    queryFn: fetchMyMarketplaceItems,
  });
}
