import { useLocalSearchParams } from "expo-router";

import { useAccount } from "@/features/auth/useAccount";
import { CustomerChat } from "@/features/chat/components/CustomerChat";

export default function ProviderConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAccount();

  if (!id || !session) return null;

  return (
    <CustomerChat
      conversationId={id}
      context="enrolment"
      userId={session.user.id}
    />
  );
}
