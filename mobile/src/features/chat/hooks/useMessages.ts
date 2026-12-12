import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { fetchMessages, subscribeToMessages } from "../api/chatApi";
import { addMessage } from "../messages";
import { type ChatMessage } from "../types";
import { chatKeys } from "./chatKeys";

// The messages of a conversation, oldest first. New messages are added as
// they arrive, without reloading.
export function useMessages(conversationId: string) {
  const queryClient = useQueryClient();

  useEffect(
    () =>
      subscribeToMessages((message) => {
        queryClient.setQueryData<ChatMessage[]>(
          chatKeys.messages(conversationId),
          (messages) => addMessage(messages, message),
        );
      }, conversationId),
    [queryClient, conversationId],
  );

  return useQuery({
    queryKey: chatKeys.messages(conversationId),
    queryFn: async () => {
      const loaded = await fetchMessages(conversationId);
      // A message can arrive while the initial history request is in flight.
      const current = queryClient.getQueryData<ChatMessage[]>(
        chatKeys.messages(conversationId),
      );
      return current?.reduce(addMessage, loaded) ?? loaded;
    },
  });
}
