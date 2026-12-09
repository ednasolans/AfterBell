import { StatusBar } from "expo-status-bar";

import { useTheme } from "./ThemeProvider";

// Light icons on a dark background and the other way round
export function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === "dark" ? "light" : "dark"} />;
}
