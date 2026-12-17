import { cardStyle } from "./card";
import { darkColors, lightColors } from "./palettes";

describe("cardStyle", () => {
  it.each([
    ["light", lightColors],
    ["dark", darkColors],
  ])("uses the surface and border of the %s palette", (_name, colors) => {
    expect(cardStyle(colors)).toMatchObject({
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
    });
  });
});
