import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { darkColors, lightColors, type ThemeColors } from "./palettes";
import { ThemeProvider } from "./ThemeProvider";
import { useThemedStyles } from "./useThemedStyles";
import { useSystemColorScheme } from "./useSystemColorScheme";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn(),
  },
}));

jest.mock("./useSystemColorScheme", () => ({
  useSystemColorScheme: jest.fn(),
}));

const createStyles = (c: ThemeColors) => ({
  screen: { backgroundColor: c.background },
});

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  return <ThemeProvider>{children}</ThemeProvider>;
}

describe("useThemedStyles", () => {
  it("builds the styles with the dark palette", async () => {
    jest.mocked(useSystemColorScheme).mockReturnValue("dark");
    const { result } = await renderHook(() => useThemedStyles(createStyles), {
      wrapper,
    });

    expect(result.current.screen.backgroundColor).toBe(darkColors.background);
  });

  it("builds the styles with the light palette", async () => {
    jest.mocked(useSystemColorScheme).mockReturnValue("light");
    const { result } = await renderHook(() => useThemedStyles(createStyles), {
      wrapper,
    });

    expect(result.current.screen.backgroundColor).toBe(lightColors.background);
  });

  it("keeps the same object while the theme does not change", async () => {
    jest.mocked(useSystemColorScheme).mockReturnValue("light");
    const { result, rerender } = await renderHook(
      () => useThemedStyles(createStyles),
      { wrapper },
    );
    const first = result.current;

    await rerender({});

    expect(result.current).toBe(first);
  });
});
