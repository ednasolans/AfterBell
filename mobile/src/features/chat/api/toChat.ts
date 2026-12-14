import { type Database } from "@/lib/database.types";

import {
  type ChatContext,
  type ChatMessage,
  type Conversation,
} from "../types";

export type ConversationRow =
  Database["public"]["Functions"]["my_conversations"]["Returns"][number];
export type MessageRow = Database["public"]["Tables"]["messages"]["Row"];

// The generated types of a function do not say which columns can be empty
export function toConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    // The CHECK constraint guarantees that context is one of ChatContext
    context: row.context as ChatContext,
    enrolmentRequestId: row.enrolment_request_id ?? null,
    marketplaceItemId: row.marketplace_item_id ?? null,
    subject: row.subject ?? null,
    otherName: row.other_name ?? null,
    isOwner: row.is_owner,
    isOpen: row.is_open,
    lastMessage: row.last_message ?? null,
    lastMessageSenderId: row.last_message_sender_id ?? null,
    lastMessageAt: row.last_message_at ?? null,
    createdAt: row.created_at,
  };
}

export function toChatMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

// Columns read from public.messages
export const MESSAGE_COLUMNS =
  "id, conversation_id, sender_id, body, created_at";
