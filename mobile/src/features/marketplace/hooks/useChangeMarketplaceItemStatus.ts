import { useMutation, useQueryClient } from "@tanstack/react-query";

import { changeMarketplaceItemStatus } from "../api/changeMarketplaceItemStatus";
import { marketplaceKeys } from "./marketplaceKeys";

export function useChangeMarketplaceItemStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: changeMarketplaceItemStatus,
    // My items, the detail and the search are out of date: a sold item leaves
    // the search and one published again comes back
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.all }),
  });
}
