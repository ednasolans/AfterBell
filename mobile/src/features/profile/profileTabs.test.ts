import { toProfileTab } from "./profileTabs";

describe("toProfileTab", () => {
  it("opens the requests when the route asks for them", () => {
    expect(toProfileTab("requests")).toBe("requests");
  });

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
