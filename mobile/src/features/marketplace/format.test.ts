import { formatItemPrice } from "./format";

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
