import { colors } from "./colors";
import {
  PALETTES,
  PROVIDER_ACCENTS,
  areaColors,
  darkColors,
  lightColors,
} from "./palettes";

describe("palettes", () => {
  it("keeps the current colours as the light palette", () => {
    expect(lightColors).toEqual(colors);
  });

  it("defines every colour role in the dark palette", () => {
    expect(Object.keys(darkColors).sort()).toEqual(
      Object.keys(lightColors).sort(),
    );
  });

  it("uses a dark background and a light text in the dark palette", () => {
    expect(darkColors.background).not.toBe(lightColors.background);
    expect(darkColors.text).not.toBe(lightColors.text);
  });

  it("maps each scheme to its palette", () => {
    expect(PALETTES.light).toBe(lightColors);
    expect(PALETTES.dark).toBe(darkColors);
  });
});

// WCAG relative luminance and contrast ratio of two "#rrggbb" colours
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe("areaColors", () => {
  it("keeps the brand palette in the customer area", () => {
    expect(areaColors("light", "customer")).toBe(lightColors);
    expect(areaColors("dark", "customer")).toBe(darkColors);
  });

  it.each(["light", "dark"] as const)(
    "only changes the primary roles in the provider area (%s)",
    (scheme) => {
      const provider = areaColors(scheme, "provider");
      expect(provider).toEqual({
        ...PALETTES[scheme],
        ...PROVIDER_ACCENTS[scheme],
      });
      expect(provider.primary).not.toBe(PALETTES[scheme].primary);
      expect(provider.background).toBe(PALETTES[scheme].background);
    },
  );

  // Only the provider accent is checked: the teal of the customer area gives
  // white text 3.4:1, below AA, and is a brand decision kept as it is
  it.each(["light", "dark"] as const)(
    "keeps the provider accent readable in %s mode",
    (scheme) => {
      const c = areaColors(scheme, "provider");
      // Buttons: white text on primary
      expect(contrast(c.white, c.primary)).toBeGreaterThanOrEqual(4.5);
      // Links and selected labels: primaryDark on the background and on primarySoft
      expect(contrast(c.primaryDark, c.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.primaryDark, c.primarySoft)).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );
});
