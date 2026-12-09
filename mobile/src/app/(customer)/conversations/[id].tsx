import { useLocalSearchParams } from "expo-router";

import { useAccount } from "@/features/auth/useAccount";
import { CustomerChat } from "@/features/chat/components/CustomerChat";

export default function ConversationScreen() {
  const { id, context } = useLocalSearchParams<{
    id: string;
    context?: string;
  }>();
  const { session } = useAccount();

  if (!id || !session) return null;

  return (
    <CustomerChat
      conversationId={id}
      context={context === "marketplace" ? "marketplace" : "enrolment"}
      userId={session.user.id}
    />
  );
}
