import { VALID_MARKETPLACE_ITEM_FORM as VALID } from "@/test-utils/marketplaceItemFixtures";

import { toMarketplaceItemInsert } from "./toMarketplaceItemInsert";

describe("toMarketplaceItemInsert", () => {
  it("trims the title", () => {
    expect(
      toMarketplaceItemInsert({ ...VALID, title: "  Shirt  " }).title,
    ).toBe("Shirt");
  });

  it("stores a blank description as null", () => {
    expect(
      toMarketplaceItemInsert({ ...VALID, description: "  " }).description,
    ).toBeNull();
  });

  it("keeps the clothing size of clothing and clears the shoe size", () => {
    const row = toMarketplaceItemInsert({ ...VALID, shoeSize: 38 });

    expect(row.clothing_size).toBe("8y");
    expect(row.shoe_size).toBeNull();
  });

  it("keeps the shoe size of footwear and clears the clothing size", () => {
    const row = toMarketplaceItemInsert({
      ...VALID,
      type: "footwear",
      shoeSize: 38,
    });

    expect(row.clothing_size).toBeNull();
    expect(row.shoe_size).toBe(38);
  });

  it("clears both sizes for the other types", () => {
    const row = toMarketplaceItemInsert({
      ...VALID,
      type: "books",
      shoeSize: 38,
    });

    expect(row.clothing_size).toBeNull();
    expect(row.shoe_size).toBeNull();
  });

  it.each(["price", "category", "type"] as const)(
    "throws when %s is missing",
    (field) => {
      expect(() =>
        toMarketplaceItemInsert({ ...VALID, [field]: null }),
      ).toThrow("must be validated");
    },
  );

  it("does not send the seller, the status or the photos", () => {
    const row = toMarketplaceItemInsert(VALID);

    expect(row).not.toHaveProperty("seller_id");
    expect(row).not.toHaveProperty("status");
    expect(row).not.toHaveProperty("photos");
  });
});
