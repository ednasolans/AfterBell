import type { ThemeColors } from "./palettes";
import { useTheme } from "./ThemeProvider";

// Header of every stack. On iOS 26 (Liquid Glass) a header without a
// background is transparent and the screen is drawn under it, so the content
// overlaps the bar. An explicit background makes it opaque: the content starts
// below the header on every platform. The screens get the same background, so
// no white flashes in dark mode while they open.
export function stackHeaderOptions(colors: ThemeColors) {
  return {
    headerTransparent: false,
    headerStyle: { backgroundColor: colors.background },
    headerTintColor: colors.text,
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.background },
  };
}

export function useStackHeaderOptions() {
  const { colors } = useTheme();
  return stackHeaderOptions(colors);
}
