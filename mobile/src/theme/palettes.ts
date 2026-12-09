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
  white: "#ffffff",
};

export const PALETTES: Record<ColorScheme, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};
