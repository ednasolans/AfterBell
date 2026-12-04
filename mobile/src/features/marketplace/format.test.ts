import { MARKETPLACE_ITEM } from "@/test-utils/marketplaceItemFixtures";

import { formatItemKind, formatItemPrice } from "./format";

describe("formatItemPrice", () => {
  it("shows Free for a gift", () => {
    expect(formatItemPrice(0)).toBe("Free");
  });

  it("shows whole prices without decimals", () => {
    expect(formatItemPrice(12)).toBe("12 €");
  });

  it("shows decimals with a comma", () => {
    expect(formatItemPrice(9.5)).toBe("9,50 €");
  });
});

describe("formatItemKind", () => {
  it("shows the clothing size", () => {
    expect(formatItemKind(MARKETPLACE_ITEM)).toBe("Clothing · 8 years");
  });

  it("shows the shoe size", () => {
    expect(
      formatItemKind({
        ...MARKETPLACE_ITEM,
        type: "footwear",
        clothingSize: null,
        shoeSize: 38,
      }),
    ).toBe("Footwear · EU 38");
  });

  it("shows only the type when there is no size", () => {
    expect(
      formatItemKind({
        ...MARKETPLACE_ITEM,
        type: "books",
        clothingSize: null,
      }),
    ).toBe("Books");
  });
});
