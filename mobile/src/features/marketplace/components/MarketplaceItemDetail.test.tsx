import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { formatDate } from "@/lib/dates";
import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchMarketplaceItemDetail } from "../api/fetchMarketplaceItemDetail";
import { MarketplaceItemDetail } from "./MarketplaceItemDetail";

jest.mock("../api/fetchMarketplaceItemDetail", () => ({
  fetchMarketplaceItemDetail: jest.fn(),
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

const ITEM = { ...MARKETPLACE_ITEM, description: "Worn twice" };

async function renderDetail() {
  const onEdit = jest.fn();
  const renderFooter = jest.fn(() => <Text>Footer</Text>);
  await render(
    <MarketplaceItemDetail
      id="item-1"
      onEdit={onEdit}
      renderFooter={renderFooter}
    />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return { onEdit, renderFooter };
}

beforeEach(() => {
  jest.resetAllMocks();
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
      screen.queryByRole("button", { name: "Edit item" }),
    ).not.toBeOnTheScreen();
  });

  it("lets the seller edit their item, without the footer", async () => {
    jest
      .mocked(fetchMarketplaceItemDetail)
      .mockResolvedValue({ item: ITEM, isMine: true });
    const { onEdit } = await renderDetail();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Edit item" }),
    );

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Footer")).not.toBeOnTheScreen();
  });
});
