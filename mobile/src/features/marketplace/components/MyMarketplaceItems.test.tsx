import { fireEvent, render, screen } from "@testing-library/react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchMyMarketplaceItems } from "../api/fetchMyMarketplaceItems";
import { MyMarketplaceItems } from "./MyMarketplaceItems";

jest.mock("../api/fetchMyMarketplaceItems", () => ({
  fetchMyMarketplaceItems: jest.fn(),
}));
jest.mock("../api/changeMarketplaceItemStatus", () => ({
  changeMarketplaceItemStatus: jest.fn(),
}));
jest.mock("../api/deleteMarketplaceItem", () => ({
  deleteMarketplaceItem: jest.fn(),
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

async function renderList() {
  const onCreate = jest.fn();
  const onOpen = jest.fn();
  const onEdit = jest.fn();
  await render(
    <MyMarketplaceItems onCreate={onCreate} onOpen={onOpen} onEdit={onEdit} />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return { onCreate, onOpen, onEdit };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("MyMarketplaceItems", () => {
  it("shows the loading view first", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockReturnValue(new Promise(() => {}));
    await renderList();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("shows an error and loads again when retrying", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockRejectedValue(new Error("failed"));
    await renderList();

    expect(
      await screen.findByText("Your items could not be loaded."),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(fetchMyMarketplaceItems).toHaveBeenCalledTimes(2);
  });

  it("invites to sell when there are no items", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([]);
    await renderList();

    expect(
      await screen.findByText("You are not selling anything yet."),
    ).toBeOnTheScreen();
  });

  it("lists the items, marking only the sold ones and the gifts", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([
      MARKETPLACE_ITEM,
      {
        ...MARKETPLACE_ITEM,
        id: "item-2",
        title: "Old boots",
        price: 0,
        status: "sold",
      },
    ]);
    await renderList();

    expect(await screen.findByText("Football shirt")).toBeOnTheScreen();
    expect(screen.getByText("12 €")).toBeOnTheScreen();
    expect(screen.getByText("Free")).toBeOnTheScreen();
    expect(screen.getAllByText("Sold")).toHaveLength(1);
  });

  it("starts selling a new item", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([]);
    const { onCreate } = await renderList();
    await screen.findByText("You are not selling anything yet.");

    await fireEvent.press(screen.getByRole("button", { name: "Sell an item" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("opens the item", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
    const { onOpen } = await renderList();

    await fireEvent.press(
      await screen.findByRole("button", { name: /^Football shirt/ }),
    );

    expect(onOpen).toHaveBeenCalledWith("item-1");
  });

  it("edits a published item from its row", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
    const { onEdit } = await renderList();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Edit Football shirt" }),
    );

    expect(onEdit).toHaveBeenCalledWith("item-1");
  });

  it("offers publishing a sold item again instead of editing it", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([
      {
        ...MARKETPLACE_ITEM,
        id: "item-2",
        title: "Old boots",
        status: "sold",
      },
    ]);
    await renderList();

    expect(
      await screen.findByRole("button", { name: "Publish Old boots again" }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Edit Old boots" }),
    ).not.toBeOnTheScreen();
  });

  it("offers Mark as sold once per published item, and not for a sold one", async () => {
    jest
      .mocked(fetchMyMarketplaceItems)
      .mockResolvedValue([
        MARKETPLACE_ITEM,
        {
          ...MARKETPLACE_ITEM,
          id: "item-2",
          title: "Old boots",
          status: "sold",
        },
      ]);
    await renderList();

    expect(
      await screen.findAllByRole("button", {
        name: "Mark Football shirt as sold",
      }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Mark Old boots as sold" }),
    ).not.toBeOnTheScreen();
  });
});
