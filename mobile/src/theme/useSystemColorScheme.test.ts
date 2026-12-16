import { renderHook } from "@testing-library/react-native";
import { useColorScheme } from "react-native";

import { useSystemColorScheme } from "./useSystemColorScheme";

// Jest fixes the phone's scheme, so the test checks that the wrapper returns
// what React Native reports. The other tests mock the wrapper to choose it.
describe("useSystemColorScheme", () => {
  it("returns the scheme React Native reports for the phone", async () => {
    const { result } = await renderHook(() => ({
      wrapped: useSystemColorScheme(),
      native: useColorScheme() ?? null,
    }));

    expect(result.current.wrapped).toBe(result.current.native);
  });
});
