import { type ItemPhoto } from "@/lib/photos";
import { VALID_MARKETPLACE_ITEM_FORM as VALID } from "@/test-utils/marketplaceItemFixtures";

import { type MarketplaceItemForm } from "./types";
import {
  DESCRIPTION_MAX_LENGTH,
  MAX_PHOTOS,
  PRICE_MAX,
  SHOE_SIZE_MAX,
  SHOE_SIZE_MIN,
  TITLE_MAX_LENGTH,
  validateMarketplaceItem,
} from "./validation";

function photos(count: number): ItemPhoto[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: "saved" as const,
    path: `seller-1/photo-${index}.jpg`,
  }));
}

function footwear(shoeSize: number | null): MarketplaceItemForm {
  return { ...VALID, type: "footwear", clothingSize: null, shoeSize };
}

describe("validateMarketplaceItem", () => {
  it("accepts a valid item", () => {
    expect(validateMarketplaceItem(VALID)).toEqual({});
  });

  describe("title", () => {
    it.each(["", "   "])("rejects a blank title (%j)", (title) => {
      expect(validateMarketplaceItem({ ...VALID, title }).title).toBeDefined();
    });

    it("accepts a title at the limit and rejects one more character", () => {
      const atLimit = "a".repeat(TITLE_MAX_LENGTH);
      expect(
        validateMarketplaceItem({ ...VALID, title: atLimit }).title,
      ).toBeUndefined();
      expect(
        validateMarketplaceItem({ ...VALID, title: `${atLimit}a` }).title,
      ).toBeDefined();
    });
  });

  describe("description", () => {
    it("accepts an empty description", () => {
      expect(
        validateMarketplaceItem({ ...VALID, description: "" }).description,
      ).toBeUndefined();
    });

    it("accepts a description at the limit and rejects one more character", () => {
      const atLimit = "a".repeat(DESCRIPTION_MAX_LENGTH);
      expect(
        validateMarketplaceItem({ ...VALID, description: atLimit }).description,
      ).toBeUndefined();
      expect(
        validateMarketplaceItem({ ...VALID, description: `${atLimit}a` })
          .description,
      ).toBeDefined();
    });
  });

  describe("price", () => {
    it("requires a price", () => {
      expect(
        validateMarketplaceItem({ ...VALID, price: null }).price,
      ).toBeDefined();
    });

    it("accepts 0, because the item can be a gift", () => {
      expect(
        validateMarketplaceItem({ ...VALID, price: 0 }).price,
      ).toBeUndefined();
    });

    it("rejects a negative price", () => {
      expect(
        validateMarketplaceItem({ ...VALID, price: -1 }).price,
      ).toBeDefined();
    });

    it("accepts the maximum price and rejects a higher one", () => {
      expect(
        validateMarketplaceItem({ ...VALID, price: PRICE_MAX }).price,
      ).toBeUndefined();
      expect(
        validateMarketplaceItem({ ...VALID, price: 1000000 }).price,
      ).toBeDefined();
    });
  });

  describe("category and type", () => {
    it("requires a category", () => {
      expect(
        validateMarketplaceItem({ ...VALID, category: null }).category,
      ).toBeDefined();
    });

    it("requires a type", () => {
      expect(
        validateMarketplaceItem({ ...VALID, type: null }).type,
      ).toBeDefined();
    });
  });

  describe("sizes", () => {
    it("requires a clothing size for clothing", () => {
      expect(
        validateMarketplaceItem({ ...VALID, clothingSize: null }).clothingSize,
      ).toBeDefined();
    });

    it.each([null, SHOE_SIZE_MIN - 1, SHOE_SIZE_MAX + 1, 38.5])(
      "rejects the shoe size %s for footwear",
      (size) => {
        expect(validateMarketplaceItem(footwear(size)).shoeSize).toBeDefined();
      },
    );

    it.each([SHOE_SIZE_MIN, 38, SHOE_SIZE_MAX])(
      "accepts the shoe size %s for footwear",
      (size) => {
        expect(
          validateMarketplaceItem(footwear(size)).shoeSize,
        ).toBeUndefined();
      },
    );

    it("does not ask for a size for the other types", () => {
      const books: MarketplaceItemForm = {
        ...VALID,
        type: "books",
        clothingSize: null,
      };
      expect(validateMarketplaceItem(books)).toEqual({});
    });
  });

  describe("photos", () => {
    it("requires at least one photo", () => {
      expect(
        validateMarketplaceItem({ ...VALID, photos: [] }).photos,
      ).toBeDefined();
    });

    it("accepts the maximum number of photos and rejects one more", () => {
      expect(
        validateMarketplaceItem({ ...VALID, photos: photos(MAX_PHOTOS) })
          .photos,
      ).toBeUndefined();
      expect(
        validateMarketplaceItem({ ...VALID, photos: photos(MAX_PHOTOS + 1) })
          .photos,
      ).toBeDefined();
    });
  });

  it("does not change the form", () => {
    const form = structuredClone({ ...VALID, title: "", price: null });
    const copy = structuredClone(form);

    validateMarketplaceItem(form);

    expect(form).toEqual(copy);
  });
});
