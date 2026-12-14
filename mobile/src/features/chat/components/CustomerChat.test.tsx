import { act, fireEvent, render, screen } from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";
import { colors } from "@/theme/colors";

import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  subscribeToMessages,
} from "../api/chatApi";
import {
  type ChatContext,
  type ChatMessage,
  type Conversation,
} from "../types";
import { CustomerChat } from "./CustomerChat";

jest.mock("../api/chatApi", () => ({
  fetchConversations: jest.fn(),
  fetchMessages: jest.fn(),
  sendMessage: jest.fn(),
  subscribeToMessages: jest.fn(),
}));

const conversation: Conversation = {
  id: "c1",
  context: "enrolment",
  enrolmentRequestId: "request",
  marketplaceItemId: null,
  subject: "Piano lessons",
  otherName: "Music school",
  isOwner: false,
  isOpen: true,
  lastMessage: null,
  lastMessageAt: null,
  lastMessageSenderId: null,
  createdAt: "2026-12-01T10:00:00Z",
};

const reply: ChatMessage = {
  id: "m1",
  conversationId: "c1",
  senderId: "provider",
  body: "Yes, places are available.",
  createdAt: "2026-12-01T10:01:00Z",
};

const sent: ChatMessage = {
  ...reply,
  id: "m2",
  senderId: "customer",
  body: "Thank you!",
  createdAt: "2026-12-01T10:02:00Z",
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(subscribeToMessages).mockReturnValue(() => undefined);
  jest.mocked(fetchMessages).mockResolvedValue([reply]);
  jest.mocked(sendMessage).mockResolvedValue(sent);
});

function renderChat(context: ChatContext = "enrolment", isOpen = true) {
  jest
    .mocked(fetchConversations)
    .mockResolvedValue([{ ...conversation, context, isOpen }]);
  return render(
    <CustomerChat conversationId="c1" context={context} userId="customer" />,
    {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    },
  );
}

it.each([
  ["enrolment", colors.accent, "#fff3c9"],
  ["marketplace", "#9ee3da", colors.primarySoft],
] as const)(
  "sends and receives messages with %s colours",
  async (context, outgoing, incoming) => {
    await renderChat(context);
    const input = await screen.findByLabelText("Write a message");
    expect(screen.getByTestId("chat-message-m1")).toHaveStyle({
      backgroundColor: incoming,
      alignSelf: "flex-start",
    });
    expect(
      screen.getByRole("button", { name: "Send", disabled: true }),
    ).toBeOnTheScreen();

    await fireEvent.changeText(input, "  Thank you!  ");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Thank you!")).toBeOnTheScreen();
    expect(screen.getByTestId("chat-message-m2")).toHaveStyle({
      backgroundColor: outgoing,
      alignSelf: "flex-end",
    });
    expect(sendMessage).toHaveBeenCalledWith({
      conversationId: "c1",
      text: "Thank you!",
    });
    expect(screen.getByLabelText("Write a message")).toHaveProp("value", "");

    const subscriber = jest
      .mocked(subscribeToMessages)
      .mock.calls.find(([, id]) => id === "c1")?.[0];
    expect(subscriber).toBeDefined();
    await act(() =>
      subscriber?.({ ...reply, id: "m3", body: "See you soon." }),
    );
    expect(await screen.findByText("See you soon.")).toBeOnTheScreen();
    expect(screen.getByTestId("chat-message-m3")).toHaveStyle({
      backgroundColor: incoming,
    });
  },
);

it("keeps the draft after a send failure and allows retry", async () => {
  jest.mocked(sendMessage).mockRejectedValueOnce(new Error("offline"));
  await renderChat();
  await fireEvent.changeText(
    await screen.findByLabelText("Write a message"),
    "Thank you!",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The message could not be sent. Try again.",
  );
  expect(screen.getByLabelText("Write a message")).toHaveProp(
    "value",
    "Thank you!",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Thank you!")).toBeOnTheScreen();
});

it("shows the history of a closed conversation without a composer", async () => {
  await renderChat("enrolment", false);

  expect(await screen.findByText(reply.body)).toBeOnTheScreen();
  expect(screen.getByText("This conversation is read-only.")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Write a message")).toBeNull();
});
