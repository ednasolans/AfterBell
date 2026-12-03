import { resolveLanguage } from "./language";

describe("resolveLanguage", () => {
  it.each(["ca", "es", "en"])("prefers the saved language %s", (preference) => {
    expect(resolveLanguage(preference, [{ languageCode: "fr" }])).toBe(
      preference,
    );
  });

  it.each([undefined, null, "fr", "es-ES", 0])(
    "uses the first supported device locale for preference %p",
    (preference) => {
      expect(
        resolveLanguage(preference, [
          { languageCode: null },
          { languageCode: "fr" },
          { languageCode: "ca" },
          { languageCode: "es" },
        ]),
      ).toBe("ca");
    },
  );

  it("falls back to English when no device locales match", () => {
    expect(resolveLanguage(undefined, [{ languageCode: "fr" }])).toBe("en");
    expect(resolveLanguage(undefined, [])).toBe("en");
  });
});
