import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import {
  startEnrolmentConversation,
  startMarketplaceConversation,
} from "../api/chatApi";
import { EnrolmentChatButton, MarketplaceChatButton } from "./StartChatButton";

jest.mock("../api/chatApi", () => ({
  startEnrolmentConversation: jest.fn(),
  startMarketplaceConversation: jest.fn(),
}));

beforeEach(() => {
  jest.resetAllMocks();
});

const cases = [
  {
    Button: EnrolmentChatButton,
    start: startEnrolmentConversation,
    label: "Open chat",
    sourceId: "request-1",
  },
  {
    Button: MarketplaceChatButton,
    start: startMarketplaceConversation,
    label: "Contact seller",
    sourceId: "item-1",
  },
];

it.each(cases)(
  "$label opens the conversation returned by the service",
  async ({ Button, start, label, sourceId }) => {
    jest.mocked(start).mockResolvedValue("conversation-2");
    const onOpen = jest.fn();
    await render(<Button sourceId={sourceId} onOpen={onOpen} />, {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    });

    await fireEvent.press(screen.getByRole("button", { name: label }));

    await waitFor(() => expect(onOpen).toHaveBeenCalledWith("conversation-2"));
    expect(start).toHaveBeenCalledWith(sourceId, expect.anything());
  },
);

it("shows an error and opens the chat only after a retry succeeds", async () => {
  jest
    .mocked(startMarketplaceConversation)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce("conversation-after-retry");
  const onOpen = jest.fn();
  await render(<MarketplaceChatButton sourceId="item-1" onOpen={onOpen} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });

  await fireEvent.press(screen.getByRole("button", { name: "Contact seller" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The conversation could not be opened. Try again.",
  );
  expect(onOpen).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole("button", { name: "Contact seller" }));
  await waitFor(() =>
    expect(onOpen).toHaveBeenCalledWith("conversation-after-retry"),
  );
});
