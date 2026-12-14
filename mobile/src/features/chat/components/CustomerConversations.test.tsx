import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchConversations, subscribeToMessages } from "../api/chatApi";
import { type Conversation } from "../types";
import { CustomerConversations } from "./CustomerConversations";

jest.mock("../api/chatApi", () => ({
  fetchConversations: jest.fn(),
  subscribeToMessages: jest.fn(),
}));

const marketplace: Conversation = {
  id: "marketplace-1",
  context: "marketplace",
  enrolmentRequestId: null,
  marketplaceItemId: "item-1",
  subject: "Skates",
  otherName: null,
  isOwner: false,
  isOpen: true,
  lastMessage: "They are still available.",
  lastMessageSenderId: "seller",
  lastMessageAt: "2026-12-07T10:00:00Z",
  createdAt: "2026-12-06T10:00:00Z",
};

const enrolment: Conversation = {
  ...marketplace,
  id: "enrolment-1",
  context: "enrolment",
  enrolmentRequestId: "request-1",
  marketplaceItemId: null,
  subject: "Piano lessons",
  otherName: "Music school",
  isOpen: false,
  lastMessage: null,
  lastMessageSenderId: null,
  lastMessageAt: null,
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(subscribeToMessages).mockReturnValue(() => undefined);
});

function renderList(onOpen = jest.fn()) {
  return render(<CustomerConversations onOpen={onOpen} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

it("switches between marketplace and activity conversations", async () => {
  jest
    .mocked(fetchConversations)
    .mockImplementation(async (context) =>
      context === "marketplace" ? [marketplace] : [enrolment],
    );
  const onOpen = jest.fn();
  await renderList(onOpen);

  expect(
    screen.getByRole("radio", { name: "Marketplace", checked: true }),
  ).toBeOnTheScreen();
  expect(await screen.findByText("Skates")).toBeOnTheScreen();
  expect(screen.getByText("Seller")).toBeOnTheScreen();
  expect(screen.getByText("They are still available.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: /Skates/ }));
  expect(onOpen).toHaveBeenCalledWith(marketplace);

  await fireEvent.press(screen.getByRole("radio", { name: "Activities" }));

  expect(
    screen.getByRole("radio", { name: "Activities", checked: true }),
  ).toBeOnTheScreen();
  expect(await screen.findByText("Piano lessons")).toBeOnTheScreen();
  expect(screen.getByText("Music school")).toBeOnTheScreen();
  expect(screen.getByText("Closed")).toBeOnTheScreen();
  expect(screen.getByText("No messages yet")).toBeOnTheScreen();
  expect(screen.queryByText("Skates")).toBeNull();
  expect(fetchConversations).toHaveBeenNthCalledWith(1, "marketplace");
  expect(fetchConversations).toHaveBeenNthCalledWith(2, "enrolment");
});

it("shows a separate empty state for each context", async () => {
  jest.mocked(fetchConversations).mockResolvedValue([]);
  await renderList();

  expect(
    await screen.findByText("You have no marketplace conversations yet."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("radio", { name: "Activities" }));

  expect(
    await screen.findByText("You have no activity conversations yet."),
  ).toBeOnTheScreen();
  expect(
    screen.queryByText("You have no marketplace conversations yet."),
  ).toBeNull();
});

it("shows loading, then allows a failed request to be retried", async () => {
  let rejectLoad: (error: Error) => void = () => undefined;
  jest
    .mocked(fetchConversations)
    .mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectLoad = reject;
        }),
    )
    .mockResolvedValueOnce([{ ...marketplace, isOwner: true, subject: null }]);
  await renderList();

  expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  await act(() => rejectLoad(new Error("offline")));
  expect(
    await screen.findByText("Your conversations could not be loaded."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

  await waitFor(() => expect(fetchConversations).toHaveBeenCalledTimes(2));
  expect(await screen.findByText("Marketplace item")).toBeOnTheScreen();
  expect(screen.getByText("Buyer")).toBeOnTheScreen();
});
