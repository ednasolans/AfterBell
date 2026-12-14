import { router } from "expo-router";

import { CustomerConversations } from "@/features/chat/components/CustomerConversations";

export default function ChatScreen() {
  return (
    <CustomerConversations
      onOpen={({ id, context }) =>
        router.push({
          pathname: "/conversations/[id]",
          params: { id, context },
        })
      }
    />
  );
}
