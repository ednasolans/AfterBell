import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  areaColors,
  PALETTES,
  type Area,
  type ColorScheme,
  type ThemeColors,
} from "./palettes";
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCE_STORAGE_KEY,
  isThemePreference,
  resolveColorScheme,
  type ThemePreference,
} from "./themePreference";
import { useSystemColorScheme } from "./useSystemColorScheme";

export type Theme = {
  colors: ThemeColors;
  scheme: ColorScheme;
  // Customer (teal) or provider (violet) accent, #263
  area: Area;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

const ThemeContext = createContext<Theme | null>(null);

// Used outside ThemeProvider (e.g. tests of a single component): light theme.
const FALLBACK_THEME: Theme = {
  colors: PALETTES.light,
  scheme: "light",
  area: "customer",
  preference: DEFAULT_THEME_PREFERENCE,
  setPreference: () => Promise.resolve(),
};

export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
  const systemScheme = useSystemColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(
    DEFAULT_THEME_PREFERENCE,
  );

  // Restore the choice saved on this phone.
  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(THEME_PREFERENCE_STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && isThemePreference(saved)) setPreferenceState(saved);
      })
      .catch((error: unknown) => {
        console.warn("Could not restore the theme preference", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    setPreferenceState(next);
    await AsyncStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, next);
  }, []);

  const scheme = resolveColorScheme(preference, systemScheme);

  const value = useMemo<Theme>(
    () => ({
      colors: PALETTES[scheme],
      scheme,
      area: "customer" as const,
      preference,
      setPreference,
    }),
    [scheme, preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

// The provider area (#263): the same theme with the violet accent. It wraps
// the (provider) layout, so every screen and header below it uses the
// provider colours in light and dark mode.
export function ProviderAreaTheme({
  children,
}: Readonly<{ children: ReactNode }>) {
  const parent = useTheme();
  const value = useMemo<Theme>(
    () => ({
      ...parent,
      area: "provider",
      colors: areaColors(parent.scheme, "provider"),
    }),
    [parent],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext) ?? FALLBACK_THEME;
}
