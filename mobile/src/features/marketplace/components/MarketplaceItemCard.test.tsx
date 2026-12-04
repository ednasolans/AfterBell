import { render, screen } from "@testing-library/react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";

import { MarketplaceItemCard } from "./MarketplaceItemCard";

jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

describe("MarketplaceItemCard", () => {
  it("shows the title, the price and the kind of the item", async () => {
    await render(<MarketplaceItemCard item={MARKETPLACE_ITEM} />);

    expect(screen.getByText("Football shirt")).toBeOnTheScreen();
    expect(screen.getByText("12 €")).toBeOnTheScreen();
    expect(screen.getByText("Clothing · 8 years")).toBeOnTheScreen();
  });

  it("shows Free for a gift", async () => {
    await render(
      <MarketplaceItemCard item={{ ...MARKETPLACE_ITEM, price: 0 }} />,
    );

    expect(screen.getByText("Free")).toBeOnTheScreen();
  });
});
