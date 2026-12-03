import {
  MARKETPLACE_ITEM,
  MARKETPLACE_ITEM_ROW,
} from "@/test-utils/marketplaceItemFixtures";

import { toMarketplaceItem, toMarketplaceItemForm } from "./toMarketplaceItem";

describe("toMarketplaceItem", () => {
  it("converts a row into an item", () => {
    expect(toMarketplaceItem(MARKETPLACE_ITEM_ROW)).toEqual(MARKETPLACE_ITEM);
  });
});

describe("toMarketplaceItemForm", () => {
  it("converts an item into the values to edit it", () => {
    expect(toMarketplaceItemForm(MARKETPLACE_ITEM)).toEqual({
      title: "Football shirt",
      description: "",
      price: 12,
      category: "football",
      type: "clothing",
      clothingSize: "8y",
      shoeSize: null,
      photos: [
        { kind: "saved", path: "seller-1/photo-a.jpg" },
        { kind: "saved", path: "seller-1/photo-b.jpg" },
      ],
    });
  });

  it("keeps the description of the item", () => {
    expect(
      toMarketplaceItemForm({ ...MARKETPLACE_ITEM, description: "Almost new" })
        .description,
    ).toBe("Almost new");
  });
});
