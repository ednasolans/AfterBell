import { toProfileTab } from "./profileTabs";

describe("toProfileTab", () => {
  it.each(["requests", "enrolments"])(
    "opens the %s when the route asks for them",
    (tab) => {
      expect(toProfileTab(tab)).toBe(tab);
    },
  );

  it.each([
    ["favourites", "favourites"],
    ["missing", undefined],
    ["empty", ""],
    ["unknown", "other"],
    ["a list", ["requests"]],
  ])("opens the favourites for %s", (_, value) => {
    expect(toProfileTab(value)).toBe("favourites");
  });
});
