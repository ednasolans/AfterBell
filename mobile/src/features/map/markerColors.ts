import { colors } from "@/theme/colors";

import { type MapMix } from "./types";

// One colour for each kind of point of the map: the markers and the legend.
// Activities use the colour of the brand.
export const MIX_COLORS: Record<MapMix, string> = {
  activities: colors.primary,
  events: "#d9731f",
  mixed: "#7048c4",
};
