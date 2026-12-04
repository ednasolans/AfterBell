import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateMarketplaceItem } from "../api/updateMarketplaceItem";
import { marketplaceKeys } from "./marketplaceKeys";

export function useUpdateMarketplaceItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateMarketplaceItem,
    // The lists and the edited item are now out of date: refetch them
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: marketplaceKeys.all }),
  });
}
