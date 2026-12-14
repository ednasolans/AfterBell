import { type ChatContext } from "../types";

// Query keys of the chat
export const chatKeys = {
  all: ["chat"] as const,
  conversations: () => [...chatKeys.all, "conversations"] as const,
  conversationList: (context?: ChatContext) =>
    [...chatKeys.conversations(), context ?? "all"] as const,
  messages: (conversationId: string) =>
    [...chatKeys.all, "messages", conversationId] as const,
};
