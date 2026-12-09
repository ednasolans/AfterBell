import { useMutation, useQueryClient } from "@tanstack/react-query";

import { sendMessage } from "../api/chatApi";
import { addMessage } from "../messages";
import { type ChatMessage } from "../types";
import { chatKeys } from "./chatKeys";

// Sends a message to a conversation. It is shown at once, without waiting for
// Realtime, and the list of conversations is refreshed.
export function useSendMessage(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => sendMessage({ conversationId, text }),
    onSuccess: (message) => {
      queryClient.setQueryData<ChatMessage[]>(
        chatKeys.messages(conversationId),
        (messages) => addMessage(messages, message),
      );
      void queryClient.invalidateQueries({
        queryKey: chatKeys.conversations(),
      });
    },
  });
}
