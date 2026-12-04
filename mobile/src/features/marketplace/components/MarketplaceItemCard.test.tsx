import { fireEvent, render, screen } from "@testing-library/react-native";

import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";

import { MarketplaceItemCard } from "./MarketplaceItemCard";

jest.mock("../api/photoStorage", () => ({
  photoUrl: (path: string) => `https://cdn.test/${path}`,
}));

describe("MarketplaceItemCard", () => {
  it("shows the title, the price and the kind of the item", async () => {
    await render(
      <MarketplaceItemCard item={MARKETPLACE_ITEM} onPress={jest.fn()} />,
    );

    expect(screen.getByText("Football shirt")).toBeOnTheScreen();
    expect(screen.getByText("12 €")).toBeOnTheScreen();
    expect(screen.getByText("Clothing · 8 years")).toBeOnTheScreen();
  });

  it("shows Free for a gift", async () => {
    await render(
      <MarketplaceItemCard
        item={{ ...MARKETPLACE_ITEM, price: 0 }}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByText("Free")).toBeOnTheScreen();
  });

  it("opens the item when pressed", async () => {
    const onPress = jest.fn();
    await render(
      <MarketplaceItemCard item={MARKETPLACE_ITEM} onPress={onPress} />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: /^Football shirt/ }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
