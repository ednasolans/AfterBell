import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert, type AlertButton, Text } from "react-native";

import { formatDate } from "@/lib/dates";
import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { deleteMarketplaceItem } from "../api/deleteMarketplaceItem";
import { fetchMarketplaceItemDetail } from "../api/fetchMarketplaceItemDetail";
import { MarketplaceItemDetail } from "./MarketplaceItemDetail";

jest.mock("../api/fetchMarketplaceItemDetail", () => ({
  fetchMarketplaceItemDetail: jest.fn(),
}));
jest.mock("../api/changeMarketplaceItemStatus", () => ({
  changeMarketplaceItemStatus: jest.fn(),
}));
jest.mock("../api/deleteMarketplaceItem", () => ({
  deleteMarketplaceItem: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (_bucket: string, path: string) => `https://cdn.test/${path}`,
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

const ITEM = { ...MARKETPLACE_ITEM, description: "Worn twice" };

async function renderDetail() {
  const onEdit = jest.fn();
  const onDeleted = jest.fn();
  const renderFooter = jest.fn(() => <Text>Footer</Text>);
  await render(
    <MarketplaceItemDetail
      id="item-1"
      onEdit={onEdit}
      onDeleted={onDeleted}
      renderFooter={renderFooter}
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return { onEdit, renderFooter, onDeleted };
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

describe("MarketplaceItemDetail", () => {
  it("shows the loading view first", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockReturnValue(new Promise(() => {}));
    await renderDetail();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("shows an error and loads again when retrying", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockRejectedValue(new Error("failed"));
    await renderDetail();

    expect(
      await screen.findByText("The item could not be loaded."),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(fetchMarketplaceItemDetail).toHaveBeenCalledTimes(2);
  });

  it("says when the item is no longer available", async () => {
    jest.mocked(fetchMarketplaceItemDetail).mockResolvedValue(null);
    await renderDetail();

    expect(
      await screen.findByText("This item is no longer available."),
    ).toBeOnTheScreen();
  });

  it("shows the item and the footer to a buyer", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: ITEM, isMine: false });
    const { renderFooter } = await renderDetail();

    expect(await screen.findByText("12 €")).toBeOnTheScreen();
    expect(screen.getByText("Clothing · 8 years")).toBeOnTheScreen();
    expect(screen.getByText("Worn twice")).toBeOnTheScreen();
    expect(
      screen.getByText(`Published on ${formatDate("2026-12-01")}`),
    ).toBeOnTheScreen();
    expect(screen.getByText("Footer")).toBeOnTheScreen();
    expect(renderFooter).toHaveBeenCalledWith(ITEM);
    expect(
      screen.queryByRole("button", { name: "Edit Football shirt" }),
    ).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Delete Football shirt" }),
    ).not.toBeOnTheScreen();
  });

  it("lets the seller edit their item, without the footer", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: ITEM, isMine: true });
    const { onEdit } = await renderDetail();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Edit Football shirt" }),
    );

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Footer")).not.toBeOnTheScreen();
  });

  it("shows a sold item to its seller with the label and without editing", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: { ...ITEM, status: "sold" }, isMine: true });
    await renderDetail();

    expect(await screen.findByText("Sold")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Publish Football shirt again" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Edit Football shirt" }),
    ).not.toBeOnTheScreen();
  });

  it("does not label a published item as sold", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: ITEM, isMine: true });
    await renderDetail();

    expect(await screen.findByText("12 €")).toBeOnTheScreen();
    expect(screen.queryByText("Sold")).not.toBeOnTheScreen();
  });

  it("leaves when the seller deletes the item", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: ITEM, isMine: true });
    jest.mocked(deleteMarketplaceItem).mockResolvedValue(undefined);
    const { onDeleted } = await renderDetail();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Delete Football shirt" }),
    );
    pressAlertButton("Delete");

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  });
});
