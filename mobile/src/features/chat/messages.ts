import { type ChatMessage } from "./types";

// Adds a message to a conversation, oldest first. The message you send also
// arrives through Realtime, so a message that is already there is not added
// again.
export function addMessage(
  messages: ChatMessage[] | undefined,
  message: ChatMessage,
): ChatMessage[] {
  const current = messages ?? [];
  if (current.some((existing) => existing.id === message.id)) {
    return current;
  }
  return [...current, message].sort(compareMessages);
}

function compareMessages(a: ChatMessage, b: ChatMessage): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.id < b.id ? -1 : 1;
}
