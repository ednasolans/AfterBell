import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { changeMarketplaceItemStatus } from "../api/changeMarketplaceItemStatus";
import { MarkAsSoldButton } from "./MarkAsSoldButton";

jest.mock("../api/changeMarketplaceItemStatus", () => ({
  changeMarketplaceItemStatus: jest.fn(),
}));

async function renderButton() {
  await render(<MarkAsSoldButton item={MARKETPLACE_ITEM} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
  await fireEvent.press(
    screen.getByRole("button", { name: "Mark Football shirt as sold" }),
  );
}

// Presses one of the buttons of the confirmation dialog shown with Alert.alert
function pressAlertButton(text: string) {
  const buttons = jest.mocked(Alert.alert).mock.calls[0][2] as AlertButton[];
  buttons.find((button) => button.text === text)?.onPress?.();
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

describe("MarkAsSoldButton", () => {
  it("asks for confirmation and marks the item as sold", async () => {
    jest.mocked(changeMarketplaceItemStatus).mockResolvedValue(undefined);
    await renderButton();

    expect(Alert.alert).toHaveBeenCalledWith(
      "Mark as sold",
      '"Football shirt" will no longer appear in the search. You can publish it again later.',
      expect.any(Array),
    );
    pressAlertButton("Mark as sold");

    await waitFor(() =>
      expect(changeMarketplaceItemStatus).toHaveBeenCalledWith(
        { id: "item-1", status: "sold" },
        expect.anything(),
      ),
    );
  });

  it("does not mark the item as sold when cancelling", async () => {
    await renderButton();

    pressAlertButton("Cancel");

    expect(changeMarketplaceItemStatus).not.toHaveBeenCalled();
  });

  it("says when the status could not be changed", async () => {
    jest
      .mocked(changeMarketplaceItemStatus)
      .mockRejectedValue(new Error("failed"));
    await renderButton();

    pressAlertButton("Mark as sold");

    expect(
      await screen.findByText(
        "The status could not be changed. Please try again.",
      ),
    ).toBeOnTheScreen();
  });

  it("disables the button while the item is being marked", async () => {
    jest
      .mocked(changeMarketplaceItemStatus)
      .mockReturnValue(new Promise(() => {}));
    await renderButton();

    pressAlertButton("Mark as sold");

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Mark Football shirt as sold" }),
      ).toBeDisabled(),
    );
  });
});
