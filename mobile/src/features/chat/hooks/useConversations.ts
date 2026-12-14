import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchConversations, subscribeToMessages } from "../api/chatApi";
import { type ChatContext } from "../types";
import { chatKeys } from "./chatKeys";

// The conversations of the logged-in account. A new message in any of them
// refreshes the list, so the last message and the order are up to date.
export function useConversations(context?: ChatContext) {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      subscribeToMessages(() => {
        void queryClient.invalidateQueries({
          queryKey: chatKeys.conversations(),
        });
      }),
    [queryClient],
  );

  return useQuery({
    queryKey: chatKeys.conversationList(context),
    queryFn: () => fetchConversations(context),
  });
}
