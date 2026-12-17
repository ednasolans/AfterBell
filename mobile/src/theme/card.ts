import type { ViewStyle } from "react-native";

import type { ThemeColors } from "./palettes";

// The rounded box of the app: a surface with a border and a soft shadow.
// The activity cards and the sections of the activity detail use it.
export function cardStyle(colors: ThemeColors): ViewStyle {
  return {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
    shadowColor: "#17342f",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  };
}
