import { isThemePreference, resolveColorScheme } from "./themePreference";

describe("isThemePreference", () => {
  it.each(["system", "light", "dark"])("accepts %s", (value) => {
    expect(isThemePreference(value)).toBe(true);
  });

  it.each([null, undefined, "", "Dark", 1])("rejects %p", (value) => {
    expect(isThemePreference(value)).toBe(false);
  });
});

describe("resolveColorScheme", () => {
  it("follows the phone when the preference is system", () => {
    expect(resolveColorScheme("system", "dark")).toBe("dark");
    expect(resolveColorScheme("system", "light")).toBe("light");
  });

  it("uses light when the phone does not say", () => {
    expect(resolveColorScheme("system", null)).toBe("light");
    expect(resolveColorScheme("system", "unspecified")).toBe("light");
  });

  it("ignores the phone when the user chose a theme", () => {
    expect(resolveColorScheme("light", "dark")).toBe("light");
    expect(resolveColorScheme("dark", "light")).toBe("dark");
  });
});
