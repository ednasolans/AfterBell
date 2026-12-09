import { renderHook } from "@testing-library/react-native";

import { stackHeaderOptions, useStackHeaderOptions } from "./header";
import { darkColors, lightColors } from "./palettes";

describe("stackHeaderOptions", () => {
  it("makes the header opaque, so the content starts below it", () => {
    expect(stackHeaderOptions(lightColors).headerTransparent).toBe(false);
  });

  it("paints the header and the screens with the background colour", () => {
    const options = stackHeaderOptions(darkColors);

    expect(options.headerStyle).toEqual({
      backgroundColor: darkColors.background,
    });
    expect(options.contentStyle).toEqual({
      backgroundColor: darkColors.background,
    });
    expect(options.headerTintColor).toBe(darkColors.text);
  });

  it("hides the line under the header", () => {
    expect(stackHeaderOptions(lightColors).headerShadowVisible).toBe(false);
  });
});

describe("useStackHeaderOptions", () => {
  it("uses the colours of the current theme", async () => {
    const { result } = await renderHook(() => useStackHeaderOptions());

    expect(result.current).toEqual(stackHeaderOptions(lightColors));
  });
});
