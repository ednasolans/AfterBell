import {
  CLOTHING_SIZE_LABELS,
  CLOTHING_SIZES,
  MARKETPLACE_ITEM_TYPE_LABELS,
  MARKETPLACE_ITEM_TYPES,
} from "./types";
import {
  CLOTHING_SIZE_OPTIONS,
  ITEM_TYPE_OPTIONS,
  SHOE_SIZE_OPTIONS,
} from "./options";

describe("ITEM_TYPE_OPTIONS", () => {
  it("has one option per type, with its label", () => {
    expect(ITEM_TYPE_OPTIONS).toEqual(
      MARKETPLACE_ITEM_TYPES.map((type) => ({
        value: type,
        label: MARKETPLACE_ITEM_TYPE_LABELS[type],
      })),
    );
    expect(ITEM_TYPE_OPTIONS).toHaveLength(6);
  });
});

describe("CLOTHING_SIZE_OPTIONS", () => {
  it("has one option per clothing size, with its label", () => {
    expect(CLOTHING_SIZE_OPTIONS).toEqual(
      CLOTHING_SIZES.map((size) => ({
        value: size,
        label: CLOTHING_SIZE_LABELS[size],
      })),
    );
  });
});

describe("SHOE_SIZE_OPTIONS", () => {
  it("goes from 16 to 48 as text", () => {
    expect(SHOE_SIZE_OPTIONS).toHaveLength(33);
    expect(SHOE_SIZE_OPTIONS[0]).toEqual({ value: "16", label: "16" });
    expect(SHOE_SIZE_OPTIONS[32]).toEqual({ value: "48", label: "48" });
  });
});
