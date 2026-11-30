import { colors } from "./colors";

// Header of every stack. On iOS 26 (Liquid Glass) a header without a
// background is transparent and the screen is drawn under it, so the content
// overlaps the bar. An explicit background makes it opaque: the content starts
// below the header on every platform.
export const STACK_HEADER_OPTIONS = {
  headerTransparent: false,
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: false,
};
