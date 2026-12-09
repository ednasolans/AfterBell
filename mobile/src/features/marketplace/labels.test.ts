import { i18n } from "@/lib/i18n/i18n";

import { clothingSizeLabel, itemStatusLabel, itemTypeLabel } from "./labels";
import { CLOTHING_SIZES, MARKETPLACE_ITEM_TYPES } from "./types";

describe("itemTypeLabel", () => {
  it.each([
    ["clothing", "Clothing"],
    ["footwear", "Footwear"],
    ["instrument", "Instrument"],
    ["books", "Books"],
    ["accessories", "Accessories"],
    ["equipment", "Equipment"],
  ] as const)("labels %s", (type, label) => {
    expect(itemTypeLabel(type)).toBe(label);
  });

  it("is translated in every language for every type", async () => {
    for (const language of ["es", "ca"]) {
      await i18n.changeLanguage(language);
      try {
        for (const type of MARKETPLACE_ITEM_TYPES) {
          expect(itemTypeLabel(type).trim()).not.toBe("");
        }
        expect(itemTypeLabel("books")).toBe(
          language === "es" ? "Libros" : "Llibres",
        );
      } finally {
        await i18n.changeLanguage("en");
      }
    }
  });
});

describe("clothingSizeLabel", () => {
  it("writes the years of the sizes of children", () => {
    expect(clothingSizeLabel("2y")).toBe("2 years");
    expect(clothingSizeLabel("16y")).toBe("16 years");
  });

  it("writes the letters of the sizes of adults in capitals", () => {
    expect(clothingSizeLabel("xs")).toBe("XS");
    expect(clothingSizeLabel("xxl")).toBe("XXL");
  });

  it("follows the language of the interface", async () => {
    await i18n.changeLanguage("ca");
    try {
      expect(clothingSizeLabel("8y")).toBe("8 anys");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("has a label for every size", () => {
    for (const size of CLOTHING_SIZES) {
      expect(clothingSizeLabel(size)).not.toBe("");
    }
  });
});

describe("itemStatusLabel", () => {
  it("labels the statuses", () => {
    expect(itemStatusLabel("published")).toBe("Published");
    expect(itemStatusLabel("sold")).toBe("Sold");
  });
});
