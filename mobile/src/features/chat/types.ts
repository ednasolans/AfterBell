// A conversation is about an enrolment request or a marketplace item
export type ChatContext = "enrolment" | "marketplace";

export interface Conversation {
  id: string;
  context: ChatContext;
  enrolmentRequestId: string | null;
  marketplaceItemId: string | null;
  // Title of the activity (or of the item)
  subject: string | null;
  // The family profile (for the provider) or the provider (for the family)
  otherName: string | null;
  // The logged-in account is the provider or the seller
  isOwner: boolean;
  // False when the request was rejected or cancelled: it can only be read
  isOpen: boolean;
  lastMessage: string | null;
  lastMessageSenderId: string | null;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
}
