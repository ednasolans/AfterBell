import { colors } from "./colors";
import { STACK_HEADER_OPTIONS } from "./header";

describe("STACK_HEADER_OPTIONS", () => {
  it("makes the header opaque, so the content starts below it", () => {
    expect(STACK_HEADER_OPTIONS.headerTransparent).toBe(false);
  });

  it("paints the header with the background colour of the app", () => {
    expect(STACK_HEADER_OPTIONS.headerStyle).toEqual({
      backgroundColor: colors.background,
    });
  });

  it("hides the line under the header", () => {
    expect(STACK_HEADER_OPTIONS.headerShadowVisible).toBe(false);
  });
});
