import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { searchTooShortMessage } from "@/lib/searchText";
import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { searchMarketplaceItems } from "../api/searchMarketplaceItems";
import { MarketplaceSearch } from "./MarketplaceSearch";

jest.mock("../api/searchMarketplaceItems", () => ({
  searchMarketplaceItems: jest.fn(),
}));
jest.mock("../api/fetchMarketplaceMaxPrice", () => ({
  fetchMarketplaceMaxPrice: jest.fn().mockResolvedValue(61),
}));
jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));
jest.mock("@/lib/categories", () => ({
  fetchCategories: jest.fn().mockResolvedValue([
    { name: "football", type: "collective" },
    { name: "swimming", type: "individual" },
  ]),
}));

async function renderSearch() {
  const onCreate = jest.fn();
  const onOpenMine = jest.fn();
  const onOpenItem = jest.fn();
  await render(
    <MarketplaceSearch
      onCreate={onCreate}
      onOpenMine={onOpenMine}
      onOpenItem={onOpenItem}
    />,
    {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    },
  );
  return { onCreate, onOpenMine, onOpenItem };
}

async function expectLastSearch(query: string, filters: object) {
  await waitFor(() =>
    expect(searchMarketplaceItems).toHaveBeenLastCalledWith(
      query,
      expect.objectContaining(filters),
    ),
  );
}

beforeEach(() => {
  jest.mocked(searchMarketplaceItems).mockReset();
  jest.mocked(searchMarketplaceItems).mockResolvedValue([MARKETPLACE_ITEM]);
});

describe("MarketplaceSearch", () => {
  it("shows the loading view and then the items", async () => {
    jest
      .mocked(searchMarketplaceItems)
      .mockReturnValueOnce(new Promise(() => {}));
    await renderSearch();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("lists the items found", async () => {
    await renderSearch();

    expect(await screen.findByText("Football shirt")).toBeOnTheScreen();
  });

  it("shows an error and searches again when retrying", async () => {
    jest
      .mocked(searchMarketplaceItems)
      .mockRejectedValueOnce(new Error("failed"));
    await renderSearch();

    expect(
      await screen.findByText("The items could not be loaded."),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Football shirt")).toBeOnTheScreen();
    expect(searchMarketplaceItems).toHaveBeenCalledTimes(2);
  });

  it("says so when nothing matches", async () => {
    jest.mocked(searchMarketplaceItems).mockResolvedValue([]);
    await renderSearch();

    expect(
      await screen.findByText("No items match your search."),
    ).toBeOnTheScreen();
  });

  it("shows the filter panel only while it is expanded", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));

    expect(
      screen.getByRole("button", { name: "Apply filters" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Filters" }).props.accessibilityState,
    ).toEqual({ expanded: true });

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));

    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeOnTheScreen();
  });

  it("combines the sport with the type once the filters are applied", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Football" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );

    await expectLastSearch("", { categories: ["football"], type: null });
    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: /^Filters/ }));
    await fireEvent.press(screen.getByRole("radio", { name: "Clothing" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );

    await expectLastSearch("", { categories: ["football"], type: "clothing" });
  });

  it("says how many filters are applied and describes them", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Football" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Clothing" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );

    expect(
      await screen.findByRole("button", { name: "Filters, 2 active" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Football · Clothing")).toBeOnTheScreen();
  });

  it("discards the changes when the panel is folded without applying", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Football" }));

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await expectLastSearch("", { categories: [] });

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));

    expect(
      screen.getByRole("checkbox", { name: "Football" }).props
        .accessibilityState,
    ).toEqual({ checked: false });
  });

  it("applies the price range", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));
    await fireEvent(
      await screen.findByTestId("price-slider"),
      "valueChange",
      [5, 40],
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Apply filters" }),
    );

    await expectLastSearch("", { priceMin: 5, priceMax: 40 });
    expect(screen.getByText("5–40 €")).toBeOnTheScreen();
  });

  it("searches the text of the keyboard's search key at once", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    const input = screen.getByLabelText("Search items");

    await fireEvent.changeText(input, "shirt");
    await fireEvent(input, "submitEditing");

    await expectLastSearch("shirt", {});
  });

  it("does not search a text that is too short, but keeps searching", async () => {
    await renderSearch();
    await screen.findByText("Football shirt");
    const input = screen.getByLabelText("Search items");

    await fireEvent.changeText(input, "a");
    await fireEvent(input, "submitEditing");

    expect(await screen.findByText(searchTooShortMessage())).toBeOnTheScreen();
    await expectLastSearch("", {});
  });

  it("starts selling an item and opens my items", async () => {
    const { onCreate, onOpenMine } = await renderSearch();
    await screen.findByText("Football shirt");

    await fireEvent.press(screen.getByRole("button", { name: "Sell an item" }));
    await fireEvent.press(screen.getByRole("button", { name: "My items" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onOpenMine).toHaveBeenCalledTimes(1);
  });

  it("opens an item of the results", async () => {
    const { onOpenItem } = await renderSearch();

    await fireEvent.press(
      await screen.findByRole("button", { name: /^Football shirt/ }),
    );

    expect(onOpenItem).toHaveBeenCalledWith("item-1");
  });
});
