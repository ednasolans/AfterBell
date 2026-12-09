import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  startEnrolmentConversation,
  startMarketplaceConversation,
  subscribeToMessages,
} from "../api/chatApi";
import { type ChatMessage } from "../types";
import { chatKeys } from "./chatKeys";
import { useConversations } from "./useConversations";
import { useMessages } from "./useMessages";
import { useSendMessage } from "./useSendMessage";
import { useStartEnrolmentConversation } from "./useStartEnrolmentConversation";
import { useStartMarketplaceConversation } from "./useStartMarketplaceConversation";

jest.mock("../api/chatApi", () => ({
  fetchConversations: jest.fn(),
  fetchMessages: jest.fn(),
  sendMessage: jest.fn(),
  startEnrolmentConversation: jest.fn(),
  startMarketplaceConversation: jest.fn(),
  subscribeToMessages: jest.fn(),
}));

function message(id: string, createdAt: string): ChatMessage {
  return { id, conversationId: "c1", senderId: "u1", body: id, createdAt };
}

const FIRST = message("m1", "2026-12-01T10:00:00Z");
const SECOND = message("m2", "2026-12-01T10:01:00Z");

const unsubscribe = jest.fn();

// The callback the hook gave to the last subscription
function lastSubscriber() {
  const calls = jest.mocked(subscribeToMessages).mock.calls;
  return calls[calls.length - 1][0];
}

async function renderWithClient<T>(hook: () => T) {
  const queryClient = createTestQueryClient();
  const invalidate = jest.spyOn(queryClient, "invalidateQueries");
  const rendered = await renderHook(hook, {
    wrapper: createQueryClientWrapper(queryClient),
  });
  return { ...rendered, queryClient, invalidate };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(subscribeToMessages).mockReturnValue(unsubscribe);
});

describe("useMessages", () => {
  it("loads the messages of the conversation", async () => {
    jest.mocked(fetchMessages).mockResolvedValue([FIRST]);
    const { result } = await renderWithClient(() => useMessages("c1"));

    await waitFor(() => expect(result.current.data).toEqual([FIRST]));
    expect(fetchMessages).toHaveBeenCalledWith("c1");
    expect(subscribeToMessages).toHaveBeenCalledWith(
      expect.any(Function),
      "c1",
    );
  });

  it("adds a new message without reloading", async () => {
    jest.mocked(fetchMessages).mockResolvedValue([FIRST]);
    const { result } = await renderWithClient(() => useMessages("c1"));
    await waitFor(() => expect(result.current.data).toEqual([FIRST]));

    await act(async () => lastSubscriber()(SECOND));

    await waitFor(() => expect(result.current.data).toEqual([FIRST, SECOND]));
    expect(fetchMessages).toHaveBeenCalledTimes(1);
  });

  it("keeps a realtime message received during the history request", async () => {
    let finishHistory: (messages: ChatMessage[]) => void = () => undefined;
    jest.mocked(fetchMessages).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishHistory = resolve;
        }),
    );
    const { result } = await renderWithClient(() => useMessages("c1"));

    await act(() => lastSubscriber()(SECOND));
    await act(() => finishHistory([FIRST]));

    await waitFor(() => expect(result.current.data).toEqual([FIRST, SECOND]));
  });

  it("does not add the same message twice", async () => {
    jest.mocked(fetchMessages).mockResolvedValue([FIRST]);
    const { result } = await renderWithClient(() => useMessages("c1"));
    await waitFor(() => expect(result.current.data).toEqual([FIRST]));

    // The message you send also arrives through Realtime
    await act(async () => {
      lastSubscriber()({ ...FIRST });
      lastSubscriber()(SECOND);
    });

    await waitFor(() => expect(result.current.data).toEqual([FIRST, SECOND]));
  });

  it("stops listening when the screen is closed", async () => {
    jest.mocked(fetchMessages).mockResolvedValue([]);
    const { unmount } = await renderWithClient(() => useMessages("c1"));

    await act(async () => unmount());

    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe("useConversations", () => {
  it("loads the conversations of one context", async () => {
    jest.mocked(fetchConversations).mockResolvedValue([]);
    const { result } = await renderWithClient(() =>
      useConversations("enrolment"),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchConversations).toHaveBeenCalledWith("enrolment");
  });

  it("refreshes the list when a message arrives", async () => {
    jest.mocked(fetchConversations).mockResolvedValue([]);
    const { result, invalidate } = await renderWithClient(() =>
      useConversations(),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    await act(async () => lastSubscriber()(FIRST));

    expect(subscribeToMessages).toHaveBeenCalledWith(expect.any(Function));
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: chatKeys.conversations(),
    });
  });

  it("stops listening when the screen is closed", async () => {
    jest.mocked(fetchConversations).mockResolvedValue([]);
    const { unmount } = await renderWithClient(() => useConversations());

    await act(async () => unmount());

    expect(unsubscribe).toHaveBeenCalled();
  });
});

describe("useSendMessage", () => {
  it("shows the sent message and refreshes the list", async () => {
    jest.mocked(sendMessage).mockResolvedValue(SECOND);
    const { result, queryClient, invalidate } = await renderWithClient(() =>
      useSendMessage("c1"),
    );
    queryClient.setQueryData(chatKeys.messages("c1"), [FIRST]);

    await act(() => result.current.mutateAsync("m2"));

    expect(sendMessage).toHaveBeenCalledWith({
      conversationId: "c1",
      text: "m2",
    });
    expect(queryClient.getQueryData(chatKeys.messages("c1"))).toEqual([
      FIRST,
      SECOND,
    ]);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: chatKeys.conversations(),
    });
  });

  it("keeps the messages when sending fails", async () => {
    jest.mocked(sendMessage).mockRejectedValue(new Error("Write a message"));
    const { result, queryClient } = await renderWithClient(() =>
      useSendMessage("c1"),
    );
    queryClient.setQueryData(chatKeys.messages("c1"), [FIRST]);

    await act(async () => {
      await expect(result.current.mutateAsync(" ")).rejects.toThrow(
        "Write a message",
      );
    });

    expect(queryClient.getQueryData(chatKeys.messages("c1"))).toEqual([FIRST]);
  });
});

describe("useStartEnrolmentConversation", () => {
  it("returns the conversation and refreshes the list", async () => {
    jest.mocked(startEnrolmentConversation).mockResolvedValue("c1");
    const { result, invalidate } = await renderWithClient(() =>
      useStartEnrolmentConversation(),
    );

    let conversationId: string | undefined;
    await act(async () => {
      conversationId = await result.current.mutateAsync("r1");
    });

    expect(conversationId).toBe("c1");
    expect(startEnrolmentConversation).toHaveBeenCalledWith(
      "r1",
      expect.anything(),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: chatKeys.conversations(),
    });
  });
});

describe("useStartMarketplaceConversation", () => {
  it("returns the conversation and refreshes the list", async () => {
    jest.mocked(startMarketplaceConversation).mockResolvedValue("c2");
    const { result, invalidate } = await renderWithClient(() =>
      useStartMarketplaceConversation(),
    );

    let conversationId: string | undefined;
    await act(async () => {
      conversationId = await result.current.mutateAsync("i1");
    });

    expect(conversationId).toBe("c2");
    expect(startMarketplaceConversation).toHaveBeenCalledWith(
      "i1",
      expect.anything(),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: chatKeys.conversations(),
    });
  });
});
