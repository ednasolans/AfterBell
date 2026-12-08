import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteMarketplaceItem } from "../api/deleteMarketplaceItem";
import { marketplaceKeys } from "./marketplaceKeys";

export function useDeleteMarketplaceItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteMarketplaceItem,
    onSuccess: () => {
      // Not awaited: the detail screen leaves in the onSuccess of mutate.
      // Awaiting the refetch would first unmount the delete button (the item
      // is gone), and TanStack Query skips the onSuccess of mutate then.
      void queryClient.invalidateQueries({ queryKey: marketplaceKeys.all });
    },
  });
}
