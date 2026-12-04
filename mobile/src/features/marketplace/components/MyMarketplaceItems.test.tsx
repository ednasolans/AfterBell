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
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

async function renderList() {
  const onCreate = jest.fn();
  const onEdit = jest.fn();
  await render(<MyMarketplaceItems onCreate={onCreate} onEdit={onEdit} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
  return { onCreate, onEdit };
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

  it("opens the item to edit it", async () => {
    jest.mocked(fetchMyMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
    const { onEdit } = await renderList();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Edit Football shirt" }),
    );

    expect(onEdit).toHaveBeenCalledWith("item-1");
  });
});
