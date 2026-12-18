import { colors } from "./colors";

export type ThemeColors = { readonly [K in keyof typeof colors]: string };
export type ColorScheme = "light" | "dark";

export const lightColors: ThemeColors = colors;

// Same roles as the light palette. Surfaces get lighter the higher they are,
// and the brand colours keep enough contrast on a dark background.
export const darkColors: ThemeColors = {
  background: "#0f1715",
  surface: "#17221f",
  surfaceMuted: "#1e2c28",
  text: "#e4eeeb",
  textMuted: "#9db1ab",
  primary: "#0d9b8e",
  primaryDark: "#7fd8cc",
  primarySoft: "#163b36",
  accent: "#f5c84b",
  border: "#2a3a36",
  danger: "#e57373",
  dangerSoft: "#3a2224",
  warning: "#f2c46d",
  warningSoft: "#3b3015",
  success: "#8fd6a5",
  successSoft: "#173a26",
  white: "#ffffff",
};

export const PALETTES: Record<ColorScheme, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

// #263: the customer and provider areas look different. The customer area
// keeps the teal of the brand; the provider area replaces the primary roles
// with violet, so every button, link and selected item changes without
// touching the screens. White text keeps at least 4.5:1 on `primary`, and
// `primaryDark` is the text and link colour on the background.
export type Area = "customer" | "provider";

type AccentRoles = Pick<ThemeColors, "primary" | "primaryDark" | "primarySoft">;

export const PROVIDER_ACCENTS: Record<ColorScheme, AccentRoles> = {
  light: { primary: "#7c3aed", primaryDark: "#5b21b6", primarySoft: "#ede9fe" },
  dark: { primary: "#7c3aed", primaryDark: "#c4b5fd", primarySoft: "#2e1f4d" },
};

export function areaColors(scheme: ColorScheme, area: Area): ThemeColors {
  const palette = PALETTES[scheme];
  return area === "provider"
    ? { ...palette, ...PROVIDER_ACCENTS[scheme] }
    : palette;
}
