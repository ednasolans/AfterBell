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
import { deleteMarketplaceItem } from "../api/deleteMarketplaceItem";
import { type MarketplaceItem } from "../types";
import { SellerItemActions } from "./SellerItemActions";

jest.mock("../api/changeMarketplaceItemStatus", () => ({
  changeMarketplaceItemStatus: jest.fn(),
}));
jest.mock("../api/deleteMarketplaceItem", () => ({
  deleteMarketplaceItem: jest.fn(),
}));

const SOLD_ITEM: MarketplaceItem = { ...MARKETPLACE_ITEM, status: "sold" };

async function renderActions(item: MarketplaceItem = MARKETPLACE_ITEM) {
  const onEdit = jest.fn();
  const onDeleted = jest.fn();
  await render(
    <SellerItemActions item={item} onEdit={onEdit} onDeleted={onDeleted} />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return { onEdit, onDeleted };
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

describe("SellerItemActions", () => {
  it("offers editing, marking as sold and deleting a published item", async () => {
    await renderActions();

    expect(
      screen.getByRole("button", { name: "Edit Football shirt" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Mark Football shirt as sold" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Delete Football shirt" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Publish Football shirt again" }),
    ).not.toBeOnTheScreen();
  });

  it("offers publishing again and deleting a sold item, but not editing it", async () => {
    await renderActions(SOLD_ITEM);

    expect(
      screen.getByRole("button", { name: "Publish Football shirt again" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Delete Football shirt" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Edit Football shirt" }),
    ).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Mark Football shirt as sold" }),
    ).not.toBeOnTheScreen();
  });

  it("edits the item", async () => {
    const { onEdit } = await renderActions();

    await fireEvent.press(
      screen.getByRole("button", { name: "Edit Football shirt" }),
    );

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("marks the item as sold after confirming", async () => {
    jest.mocked(changeMarketplaceItemStatus).mockResolvedValue(undefined);
    await renderActions();

    await fireEvent.press(
      screen.getByRole("button", { name: "Mark Football shirt as sold" }),
    );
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
    await renderActions();

    await fireEvent.press(
      screen.getByRole("button", { name: "Mark Football shirt as sold" }),
    );
    pressAlertButton("Cancel");

    expect(changeMarketplaceItemStatus).not.toHaveBeenCalled();
  });

  it("publishes a sold item again without asking", async () => {
    jest.mocked(changeMarketplaceItemStatus).mockResolvedValue(undefined);
    await renderActions(SOLD_ITEM);

    await fireEvent.press(
      screen.getByRole("button", { name: "Publish Football shirt again" }),
    );

    expect(Alert.alert).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(changeMarketplaceItemStatus).toHaveBeenCalledWith(
        { id: "item-1", status: "published" },
        expect.anything(),
      ),
    );
  });

  it("disables the status button while the status changes", async () => {
    // A request that never finishes, to see the "changing" state
    jest
      .mocked(changeMarketplaceItemStatus)
      .mockReturnValue(new Promise(() => {}));
    await renderActions(SOLD_ITEM);

    await fireEvent.press(
      screen.getByRole("button", { name: "Publish Football shirt again" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Publish Football shirt again" }),
      ).toBeDisabled(),
    );
  });

  it("says when the status could not be changed", async () => {
    jest
      .mocked(changeMarketplaceItemStatus)
      .mockRejectedValue(new Error("failed"));
    await renderActions(SOLD_ITEM);

    await fireEvent.press(
      screen.getByRole("button", { name: "Publish Football shirt again" }),
    );

    expect(
      await screen.findByText(
        "The status could not be changed. Please try again.",
      ),
    ).toBeOnTheScreen();
  });

  it("deletes the item after confirming and tells the screen", async () => {
    jest.mocked(deleteMarketplaceItem).mockResolvedValue(undefined);
    const { onDeleted } = await renderActions();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete Football shirt" }),
    );
    expect(Alert.alert).toHaveBeenCalledWith(
      "Delete item",
      'Do you want to delete "Football shirt" and its photos? This cannot be undone.',
      expect.any(Array),
    );
    pressAlertButton("Delete");

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(deleteMarketplaceItem).toHaveBeenCalledWith(
      "item-1",
      expect.anything(),
    );
  });

  it("says when the item could not be deleted and stays", async () => {
    jest.mocked(deleteMarketplaceItem).mockRejectedValue(new Error("failed"));
    const { onDeleted } = await renderActions();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete Football shirt" }),
    );
    pressAlertButton("Delete");

    expect(
      await screen.findByText(
        "The item could not be deleted. Please try again.",
      ),
    ).toBeOnTheScreen();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
