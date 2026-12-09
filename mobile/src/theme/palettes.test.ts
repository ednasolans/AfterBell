import { colors } from "./colors";
import { PALETTES, darkColors, lightColors } from "./palettes";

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
