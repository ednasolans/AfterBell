import { i18n } from "@/lib/i18n/i18n";

import {
  clothingSizeOptions,
  itemTypeOptions,
  SHOE_SIZE_OPTIONS,
} from "./options";
import { CLOTHING_SIZES, MARKETPLACE_ITEM_TYPES } from "./types";

describe("itemTypeOptions", () => {
  it("has one option per type, with its label", () => {
    const options = itemTypeOptions();

    expect(options.map(({ value }) => value)).toEqual([
      ...MARKETPLACE_ITEM_TYPES,
    ]);
    expect(options[0]).toEqual({ value: "clothing", label: "Clothing" });
  });

  it("follows the language of the interface", async () => {
    await i18n.changeLanguage("es");
    try {
      expect(itemTypeOptions()[1]).toEqual({
        value: "footwear",
        label: "Calzado",
      });
    } finally {
      await i18n.changeLanguage("en");
    }
  });
});

describe("clothingSizeOptions", () => {
  it("has one option per clothing size, with its label", () => {
    const options = clothingSizeOptions();

    expect(options.map(({ value }) => value)).toEqual([...CLOTHING_SIZES]);
    expect(options[3]).toEqual({ value: "8y", label: "8 years" });
    expect(options[12]).toEqual({ value: "xl", label: "XL" });
  });
});

describe("SHOE_SIZE_OPTIONS", () => {
  it("goes from 16 to 48 as text", () => {
    expect(SHOE_SIZE_OPTIONS).toHaveLength(33);
    expect(SHOE_SIZE_OPTIONS[0]).toEqual({ value: "16", label: "16" });
    expect(SHOE_SIZE_OPTIONS[32]).toEqual({ value: "48", label: "48" });
  });
});
