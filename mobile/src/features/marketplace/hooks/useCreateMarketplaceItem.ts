import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createMarketplaceItem } from "../api/createMarketplaceItem";
import { marketplaceKeys } from "./marketplaceKeys";

export function useCreateMarketplaceItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createMarketplaceItem,
    // The lists of items are now out of date: refetch them
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.all }),
  });
}
