import { useMutation, useQueryClient } from "@tanstack/react-query";

import { startMarketplaceConversation } from "../api/chatApi";
import { chatKeys } from "./chatKeys";

// Opens the chat with the seller of an item and returns its id, to navigate to it
export function useStartMarketplaceConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startMarketplaceConversation,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatKeys.conversations(),
      });
    },
  });
}
