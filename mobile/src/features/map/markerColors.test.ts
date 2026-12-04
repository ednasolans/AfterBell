import { MIX_COLORS } from "./markerColors";
import { MAP_MIXES } from "./types";

describe("MIX_COLORS", () => {
  it("has a different colour for each mix", () => {
    const used = MAP_MIXES.map((mix) => MIX_COLORS[mix]);
    expect(new Set(used).size).toBe(MAP_MIXES.length);
  });
});
