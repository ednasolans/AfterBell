import { categoryLabel } from "@/lib/activityCategories";
import { i18n } from "@/lib/i18n/i18n";

import {
  changeTypeFilter,
  countMarketplaceFilters,
  describeMarketplaceFilters,
  nudgePriceRange,
  priceRangeToFilters,
} from "./filters";
import { type MarketplaceFilters, NO_MARKETPLACE_FILTERS } from "./types";

const CLOTHING_FILTERS: MarketplaceFilters = {
  categories: ["football"],
  type: "clothing",
  clothingSize: "8y",
  shoeSize: null,
  priceMin: null,
  priceMax: null,
};

describe("changeTypeFilter", () => {
  it("clears the sizes when the type changes, keeping the categories", () => {
    expect(changeTypeFilter(CLOTHING_FILTERS, "footwear")).toEqual({
      categories: ["football"],
      type: "footwear",
      clothingSize: null,
      shoeSize: null,
      priceMin: null,
      priceMax: null,
    });
  });

  it("keeps the size when the type is the same", () => {
    expect(changeTypeFilter(CLOTHING_FILTERS, "clothing")).toEqual(
      CLOTHING_FILTERS,
    );
  });

  it("clears the sizes when the type is removed", () => {
    expect(changeTypeFilter(CLOTHING_FILTERS, null)).toEqual({
      ...NO_MARKETPLACE_FILTERS,
      categories: ["football"],
    });
  });

  it("does not change its input", () => {
    const input = { ...CLOTHING_FILTERS };

    changeTypeFilter(input, "books");

    expect(input).toEqual(CLOTHING_FILTERS);
  });
});

const ALL_FILTERS: MarketplaceFilters = {
  categories: ["football", "swimming"],
  type: "clothing",
  clothingSize: "8y",
  shoeSize: null,
  priceMin: 5,
  priceMax: 40,
};

describe("countMarketplaceFilters", () => {
  it("counts nothing without filters", () => {
    expect(countMarketplaceFilters(NO_MARKETPLACE_FILTERS)).toBe(0);
  });

  it("counts one per sport, the type, the size and the price", () => {
    expect(countMarketplaceFilters(ALL_FILTERS)).toBe(5);
  });

  it("counts the price once, even with only one limit", () => {
    expect(
      countMarketplaceFilters({ ...NO_MARKETPLACE_FILTERS, priceMax: 40 }),
    ).toBe(1);
  });

  it("counts a shoe size as the size", () => {
    expect(
      countMarketplaceFilters({
        ...NO_MARKETPLACE_FILTERS,
        type: "footwear",
        shoeSize: 38,
      }),
    ).toBe(2);
  });
});

describe("describeMarketplaceFilters", () => {
  const label = (name: string) => categoryLabel(name);

  it("is null without filters", () => {
    expect(
      describeMarketplaceFilters(NO_MARKETPLACE_FILTERS, label),
    ).toBeNull();
  });

  it("joins the sports, the type, the size and the price", () => {
    expect(describeMarketplaceFilters(ALL_FILTERS, label)).toBe(
      "Football, Swimming · Clothing · 8 years · 5–40 €",
    );
  });

  it("describes a shoe size", () => {
    expect(
      describeMarketplaceFilters(
        {
          ...NO_MARKETPLACE_FILTERS,
          type: "footwear",
          shoeSize: 38,
        },
        label,
      ),
    ).toBe("Footwear · EU 38");
  });

  it("follows the language of the interface", async () => {
    await i18n.changeLanguage("es");
    try {
      expect(
        describeMarketplaceFilters(
          {
            ...NO_MARKETPLACE_FILTERS,
            shoeSize: 38,
            priceMin: 5,
            priceMax: null,
          },
          label,
        ),
      ).toBe("UE 38 · Desde 5 €");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it.each([
    [{ priceMin: 5, priceMax: null }, "From 5 €"],
    [{ priceMin: null, priceMax: 40 }, "Up to 40 €"],
    [{ priceMin: 9.5, priceMax: 40 }, "9,50–40 €"],
  ])("describes the price %j", (price, expected) => {
    expect(
      describeMarketplaceFilters(
        { ...NO_MARKETPLACE_FILTERS, ...price },
        label,
      ),
    ).toBe(expected);
  });
});

describe("priceRangeToFilters", () => {
  it("leaves both limits out when the slider is at both ends", () => {
    expect(priceRangeToFilters(0, 61, 61)).toEqual({
      priceMin: null,
      priceMax: null,
    });
  });

  it("sends both limits when the thumbs are inside", () => {
    expect(priceRangeToFilters(5, 40, 61)).toEqual({
      priceMin: 5,
      priceMax: 40,
    });
  });

  it("leaves out only the maximum when the right thumb is at the top", () => {
    expect(priceRangeToFilters(5, 61, 61)).toEqual({
      priceMin: 5,
      priceMax: null,
    });
  });

  it("leaves out only the minimum when the left thumb is at 0", () => {
    expect(priceRangeToFilters(0, 40, 61)).toEqual({
      priceMin: null,
      priceMax: 40,
    });
  });
});

describe("nudgePriceRange", () => {
  it("moves each thumb one step up and down", () => {
    expect(nudgePriceRange([5, 40], 0, 1, 61)).toEqual([6, 40]);
    expect(nudgePriceRange([5, 40], 0, -1, 61)).toEqual([4, 40]);
    expect(nudgePriceRange([5, 40], 1, 1, 61)).toEqual([5, 41]);
    expect(nudgePriceRange([5, 40], 1, -1, 61)).toEqual([5, 39]);
  });

  it("does not go below 0 or above the top", () => {
    expect(nudgePriceRange([0, 40], 0, -1, 61)).toEqual([0, 40]);
    expect(nudgePriceRange([5, 61], 1, 1, 61)).toEqual([5, 61]);
  });

  it("does not cross the other thumb", () => {
    expect(nudgePriceRange([40, 40], 0, 1, 61)).toEqual([40, 40]);
    expect(nudgePriceRange([40, 40], 1, -1, 61)).toEqual([40, 40]);
  });

  it("does not change its input", () => {
    const range: [number, number] = [5, 40];

    nudgePriceRange(range, 0, 1, 61);

    expect(range).toEqual([5, 40]);
  });
});
