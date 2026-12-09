import { supabase } from "@/lib/supabase";
import { createQueryBuilderMock } from "@/test-utils/supabaseQueryMock";

import {
  CONVERSATIONS_LIMIT,
  fetchConversations,
  fetchMessages,
  MESSAGES_LIMIT,
  sendMessage,
  startEnrolmentConversation,
  startMarketplaceConversation,
  subscribeToMessages,
} from "./chatApi";
import { type ConversationRow, type MessageRow } from "./toChat";

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
    channel: jest.fn(),
    removeChannel: jest.fn(),
  },
}));

type Result = { data: unknown; error: { message: string } | null };

function mockRpc(result: Result) {
  jest
    .mocked(supabase.rpc)
    .mockResolvedValueOnce(
      result as unknown as Awaited<ReturnType<typeof supabase.rpc>>,
    );
}

function mockFrom(result: Result) {
  const query = createQueryBuilderMock(result);
  jest
    .mocked(supabase.from)
    .mockReturnValue(query as unknown as ReturnType<typeof supabase.from>);
  return query;
}

const CONVERSATION_ROW: ConversationRow = {
  id: "c1",
  context: "enrolment",
  enrolment_request_id: "r1",
  marketplace_item_id: null as unknown as string,
  subject: "Football",
  other_name: "Club A",
  is_owner: false,
  is_open: true,
  last_message: "Hello",
  last_message_sender_id: "u1",
  last_message_at: "2026-12-01T10:00:00Z",
  created_at: "2026-12-01T09:00:00Z",
};

function messageRow(id: string, createdAt: string): MessageRow {
  return {
    id,
    conversation_id: "c1",
    sender_id: "u1",
    body: `Message ${id}`,
    created_at: createdAt,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("fetchConversations", () => {
  it("returns the conversations of the account", async () => {
    mockRpc({ data: [CONVERSATION_ROW], error: null });

    await expect(fetchConversations()).resolves.toEqual([
      {
        id: "c1",
        context: "enrolment",
        enrolmentRequestId: "r1",
        marketplaceItemId: null,
        subject: "Football",
        otherName: "Club A",
        isOwner: false,
        isOpen: true,
        lastMessage: "Hello",
        lastMessageSenderId: "u1",
        lastMessageAt: "2026-12-01T10:00:00Z",
        createdAt: "2026-12-01T09:00:00Z",
      },
    ]);
    expect(supabase.rpc).toHaveBeenCalledWith("my_conversations", {
      p_context: undefined,
      p_limit: CONVERSATIONS_LIMIT,
    });
  });

  it("asks only for one context", async () => {
    mockRpc({ data: [], error: null });

    await fetchConversations("marketplace");

    expect(supabase.rpc).toHaveBeenCalledWith("my_conversations", {
      p_context: "marketplace",
      p_limit: CONVERSATIONS_LIMIT,
    });
  });

  it("gives empty values for a conversation without messages", async () => {
    mockRpc({
      data: [
        {
          ...CONVERSATION_ROW,
          subject: null,
          other_name: null,
          last_message: null,
          last_message_sender_id: null,
          last_message_at: null,
        },
      ],
      error: null,
    });

    const [conversation] = await fetchConversations();

    expect(conversation).toMatchObject({
      subject: null,
      otherName: null,
      lastMessage: null,
      lastMessageSenderId: null,
      lastMessageAt: null,
    });
  });

  it("throws the error of the database", async () => {
    mockRpc({ data: null, error: { message: "Network error" } });

    await expect(fetchConversations()).rejects.toThrow("Network error");
  });
});

describe("fetchMessages", () => {
  it("returns the last messages, oldest first", async () => {
    const query = mockFrom({
      data: [
        messageRow("m2", "2026-12-01T10:01:00Z"),
        messageRow("m1", "2026-12-01T10:00:00Z"),
      ],
      error: null,
    });

    const messages = await fetchMessages("c1");

    expect(messages.map((message) => message.id)).toEqual(["m1", "m2"]);
    expect(messages[0]).toEqual({
      id: "m1",
      conversationId: "c1",
      senderId: "u1",
      body: "Message m1",
      createdAt: "2026-12-01T10:00:00Z",
    });
    expect(supabase.from).toHaveBeenCalledWith("messages");
    expect(query.eq).toHaveBeenCalledWith("conversation_id", "c1");
    expect(query.order).toHaveBeenCalledWith("created_at", {
      ascending: false,
    });
    expect(query.limit).toHaveBeenCalledWith(MESSAGES_LIMIT);
  });

  it("throws the error of the database", async () => {
    mockFrom({ data: null, error: { message: "Network error" } });

    await expect(fetchMessages("c1")).rejects.toThrow("Network error");
  });
});

describe("sendMessage", () => {
  it("sends the text without the spaces around it", async () => {
    const query = mockFrom({
      data: messageRow("m1", "2026-12-01T10:00:00Z"),
      error: null,
    });

    const message = await sendMessage({ conversationId: "c1", text: " Hi " });

    expect(query.insert).toHaveBeenCalledWith({
      conversation_id: "c1",
      body: "Hi",
    });
    expect(query.single).toHaveBeenCalled();
    expect(message.id).toBe("m1");
  });

  it("does not send an empty message", async () => {
    await expect(
      sendMessage({ conversationId: "c1", text: "   " }),
    ).rejects.toThrow("Write a message");
    expect(supabase.from).not.toHaveBeenCalled();
  });

  it("throws the error of the database", async () => {
    mockFrom({
      data: null,
      error: {
        message:
          'new row violates row-level security policy for table "messages"',
      },
    });

    await expect(
      sendMessage({ conversationId: "c1", text: "Hi" }),
    ).rejects.toThrow("row-level security");
  });
});

describe("startEnrolmentConversation", () => {
  it("returns the id of the conversation", async () => {
    mockRpc({ data: "c1", error: null });

    await expect(startEnrolmentConversation("r1")).resolves.toBe("c1");
    expect(supabase.rpc).toHaveBeenCalledWith("start_enrolment_conversation", {
      p_request_id: "r1",
    });
  });

  it("throws the error of the database", async () => {
    mockRpc({
      data: null,
      error: { message: "Only pending or accepted requests can start a chat" },
    });

    await expect(startEnrolmentConversation("r1")).rejects.toThrow(
      "Only pending or accepted requests can start a chat",
    );
  });
});

describe("startMarketplaceConversation", () => {
  it("returns the id of the conversation", async () => {
    mockRpc({ data: "c2", error: null });

    await expect(startMarketplaceConversation("i1")).resolves.toBe("c2");
    expect(supabase.rpc).toHaveBeenCalledWith(
      "start_marketplace_conversation",
      { p_item_id: "i1" },
    );
  });

  it("throws the error of the database", async () => {
    mockRpc({
      data: null,
      error: { message: "This item has already been sold" },
    });

    await expect(startMarketplaceConversation("i1")).rejects.toThrow(
      "This item has already been sold",
    );
  });
});

describe("subscribeToMessages", () => {
  function mockChannel() {
    const channel = {
      on: jest.fn(),
      subscribe: jest.fn(),
    };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    jest
      .mocked(supabase.channel)
      .mockReturnValue(
        channel as unknown as ReturnType<typeof supabase.channel>,
      );
    return channel;
  }

  it("listens to the new messages of one conversation", () => {
    const channel = mockChannel();
    const onMessage = jest.fn();

    subscribeToMessages(onMessage, "c1");

    expect(channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: "conversation_id=eq.c1",
      },
      expect.any(Function),
    );
    expect(channel.subscribe).toHaveBeenCalled();

    const onInsert = channel.on.mock.calls[0][2] as (payload: {
      new: MessageRow;
    }) => void;
    onInsert({ new: messageRow("m1", "2026-12-01T10:00:00Z") });

    expect(onMessage).toHaveBeenCalledWith({
      id: "m1",
      conversationId: "c1",
      senderId: "u1",
      body: "Message m1",
      createdAt: "2026-12-01T10:00:00Z",
    });
  });

  it("listens to every conversation without an id", () => {
    const channel = mockChannel();

    subscribeToMessages(jest.fn());

    expect(channel.on.mock.calls[0][1]).not.toHaveProperty("filter");
  });

  it("gives each subscription its own channel", () => {
    mockChannel();

    subscribeToMessages(jest.fn(), "c1");
    subscribeToMessages(jest.fn(), "c1");

    const [first, second] = jest
      .mocked(supabase.channel)
      .mock.calls.map(([name]) => name);
    expect(first).not.toBe(second);
  });

  it("stops listening", () => {
    const channel = mockChannel();

    const unsubscribe = subscribeToMessages(jest.fn(), "c1");
    unsubscribe();

    expect(supabase.removeChannel).toHaveBeenCalledWith(channel);
  });
});
