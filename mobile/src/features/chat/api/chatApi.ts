import { supabase } from "@/lib/supabase";

import {
  type ChatContext,
  type ChatMessage,
  type Conversation,
} from "../types";
import { prepareMessage, validateMessage } from "../validation";
import {
  MESSAGE_COLUMNS,
  type MessageRow,
  toChatMessage,
  toConversation,
} from "./toChat";

// The most the list returns at once
export const CONVERSATIONS_LIMIT = 100;
// The last messages shown when a conversation is opened
export const MESSAGES_LIMIT = 50;

// The conversations of the logged-in account, most recent first. Without a
// context, both enrolments and the marketplace.
export async function fetchConversations(
  context?: ChatContext,
): Promise<Conversation[]> {
  const { data, error } = await supabase.rpc("my_conversations", {
    p_context: context,
    p_limit: CONVERSATIONS_LIMIT,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data.map(toConversation);
}

// The last messages of a conversation, oldest first
export async function fetchMessages(
  conversationId: string,
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(MESSAGES_LIMIT);
  if (error) {
    throw new Error(error.message);
  }
  return data.map(toChatMessage).reverse();
}

// Sends a message and returns it as saved. The database sets the sender and
// the time.
export async function sendMessage({
  conversationId,
  text,
}: {
  conversationId: string;
  text: string;
}): Promise<ChatMessage> {
  const invalid = validateMessage(text);
  if (invalid) {
    throw new Error(invalid);
  }
  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: conversationId, body: prepareMessage(text) })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) {
    throw new Error(error.message);
  }
  return toChatMessage(data);
}

// Opens the conversation of an enrolment request, or returns the one it
// already has. Fails if the request is not pending or accepted.
export async function startEnrolmentConversation(
  requestId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("start_enrolment_conversation", {
    p_request_id: requestId,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

// Opens the conversation of the logged-in buyer about a marketplace item, or
// returns the one they already have. Fails for a sold item without a chat, or
// for the seller's own item.
export async function startMarketplaceConversation(
  itemId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc("start_marketplace_conversation", {
    p_item_id: itemId,
  });
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

// Each subscription gets its own channel, so two screens listening to the same
// conversation do not share it
let channelCount = 0;

// Calls onMessage with every new message the logged-in account can read:
// of one conversation, or of all of them without a conversationId. Realtime
// applies the policies of public.messages, so other people's messages never
// arrive. Returns the function that stops listening.
export function subscribeToMessages(
  onMessage: (message: ChatMessage) => void,
  conversationId?: string,
): () => void {
  channelCount += 1;
  const channel = supabase
    .channel(`chat:${conversationId ?? "all"}:${channelCount}`)
    .on<MessageRow>(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        ...(conversationId
          ? { filter: `conversation_id=eq.${conversationId}` }
          : {}),
      },
      (payload) => onMessage(toChatMessage(payload.new)),
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
