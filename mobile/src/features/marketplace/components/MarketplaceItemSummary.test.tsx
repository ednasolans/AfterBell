import { render, screen } from "@testing-library/react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";

import { MarketplaceItemSummary } from "./MarketplaceItemSummary";

jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

describe("MarketplaceItemSummary", () => {
  it("shows the title, the price and the kind of the item", async () => {
    await render(<MarketplaceItemSummary item={MARKETPLACE_ITEM} />);

    expect(screen.getByText("Football shirt")).toBeOnTheScreen();
    expect(screen.getByText("12 €")).toBeOnTheScreen();
    expect(screen.getByText("Clothing · 8 years")).toBeOnTheScreen();
  });

  it("shows Free for a gift", async () => {
    await render(
      <MarketplaceItemSummary item={{ ...MARKETPLACE_ITEM, price: 0 }} />,
    );

    expect(screen.getByText("Free")).toBeOnTheScreen();
  });

  it("marks only the sold items", async () => {
    const { rerender } = await render(
      <MarketplaceItemSummary item={MARKETPLACE_ITEM} />,
    );
    expect(screen.queryByText("Sold")).not.toBeOnTheScreen();

    await rerender(
      <MarketplaceItemSummary item={{ ...MARKETPLACE_ITEM, status: "sold" }} />,
    );

    expect(screen.getByText("Sold")).toBeOnTheScreen();
  });
});
