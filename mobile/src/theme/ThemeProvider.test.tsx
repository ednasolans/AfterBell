import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { areaColors, darkColors, lightColors } from "./palettes";
import { ProviderAreaTheme, ThemeProvider, useTheme } from "./ThemeProvider";
import { THEME_PREFERENCE_STORAGE_KEY } from "./themePreference";
import { useSystemColorScheme } from "./useSystemColorScheme";

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));

jest.mock("./useSystemColorScheme", () => ({
  useSystemColorScheme: jest.fn(),
}));

const mockedGetItem = jest.mocked(AsyncStorage.getItem);
const mockedSetItem = jest.mocked(AsyncStorage.setItem);
const mockedSystemScheme = jest.mocked(useSystemColorScheme);

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  return <ThemeProvider>{children}</ThemeProvider>;
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetItem.mockResolvedValue(null);
    mockedSetItem.mockResolvedValue(undefined);
    mockedSystemScheme.mockReturnValue("light");
  });

  it("follows the phone when nothing was saved", async () => {
    mockedSystemScheme.mockReturnValue("dark");
    const { result } = await renderHook(() => useTheme(), { wrapper });

    expect(result.current.preference).toBe("system");
    expect(result.current.scheme).toBe("dark");
    expect(result.current.colors).toBe(darkColors);
  });

  it("restores the saved preference", async () => {
    mockedGetItem.mockResolvedValue("dark");
    const { result } = await renderHook(() => useTheme(), { wrapper });

    await waitFor(() => expect(result.current.preference).toBe("dark"));
    expect(result.current.colors).toBe(darkColors);
    expect(mockedGetItem).toHaveBeenCalledWith(THEME_PREFERENCE_STORAGE_KEY);
  });

  it("ignores an unknown saved value", async () => {
    mockedGetItem.mockResolvedValue("purple");
    const { result } = await renderHook(() => useTheme(), { wrapper });

    await waitFor(() => expect(mockedGetItem).toHaveBeenCalled());
    expect(result.current.preference).toBe("system");
  });

  it("keeps the default when the saved value cannot be read", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockedGetItem.mockRejectedValue(new Error("storage"));
    const { result } = await renderHook(() => useTheme(), { wrapper });

    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(result.current.preference).toBe("system");
    warn.mockRestore();
  });

  it("changes and saves the preference", async () => {
    const { result } = await renderHook(() => useTheme(), { wrapper });

    await act(async () => {
      await result.current.setPreference("dark");
    });

    expect(result.current.scheme).toBe("dark");
    expect(result.current.colors).toBe(darkColors);
    expect(mockedSetItem).toHaveBeenCalledWith(
      THEME_PREFERENCE_STORAGE_KEY,
      "dark",
    );
  });
});

describe("useTheme outside ThemeProvider", () => {
  it("returns the light theme", async () => {
    const { result } = await renderHook(() => useTheme());

    expect(result.current.scheme).toBe("light");
    expect(result.current.colors).toBe(lightColors);
    await expect(result.current.setPreference("dark")).resolves.toBeUndefined();
  });
});

describe("ProviderAreaTheme", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetItem.mockResolvedValue(null);
    mockedSetItem.mockResolvedValue(undefined);
  });

  function providerWrapper({ children }: Readonly<{ children: ReactNode }>) {
    return (
      <ThemeProvider>
        <ProviderAreaTheme>{children}</ProviderAreaTheme>
      </ThemeProvider>
    );
  }

  it.each(["light", "dark"] as const)(
    "uses the violet accent of the provider area in %s mode",
    async (scheme) => {
      mockedSystemScheme.mockReturnValue(scheme);
      const { result } = await renderHook(() => useTheme(), {
        wrapper: providerWrapper,
      });

      expect(result.current.area).toBe("provider");
      expect(result.current.scheme).toBe(scheme);
      expect(result.current.colors).toEqual(areaColors(scheme, "provider"));
    },
  );

  it("keeps the customer accent outside the provider area", async () => {
    mockedSystemScheme.mockReturnValue("light");
    const { result } = await renderHook(() => useTheme(), { wrapper });

    expect(result.current.area).toBe("customer");
    expect(result.current.colors).toBe(lightColors);
  });

  it("still changes the appearance from the provider area", async () => {
    mockedSystemScheme.mockReturnValue("light");
    const { result } = await renderHook(() => useTheme(), {
      wrapper: providerWrapper,
    });

    await act(() => result.current.setPreference("dark"));

    expect(result.current.colors).toEqual(areaColors("dark", "provider"));
    expect(mockedSetItem).toHaveBeenCalledWith(
      THEME_PREFERENCE_STORAGE_KEY,
      "dark",
    );
  });
});
