import { useMutation, useQueryClient } from "@tanstack/react-query";

import { startEnrolmentConversation } from "../api/chatApi";
import { chatKeys } from "./chatKeys";

// Opens the chat of an enrolment request and returns its id, to navigate to it
export function useStartEnrolmentConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startEnrolmentConversation,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: chatKeys.conversations(),
      });
    },
  });
}
