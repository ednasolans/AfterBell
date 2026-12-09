import { useColorScheme } from "react-native";

// Wrapper around React Native's hook, so tests can choose the phone's scheme.
export function useSystemColorScheme(): string | null {
  return useColorScheme() ?? null;
}
