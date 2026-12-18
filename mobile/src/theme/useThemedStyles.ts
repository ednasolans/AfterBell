import { useMemo } from "react";

import type { ThemeColors } from "./palettes";
import { useTheme } from "./ThemeProvider";

// Styles that depend on the theme. Declare the factory outside the component
// so it is created once:
//   const createStyles = (c: ThemeColors) => StyleSheet.create({ ... });
//   const styles = useThemedStyles(createStyles);
export function useThemedStyles<T>(factory: (colors: ThemeColors) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
