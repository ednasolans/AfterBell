import { freePhotoPositions } from "./photoPositions";

describe("freePhotoPositions", () => {
  it.each([
    [[], 3, [1, 2, 3]],
    [[2], 2, [1, 3]],
    [[1, 3], 1, [2]],
    [[1, 2, 3], 0, []],
    [[3], 1, [1]],
  ])("with used %j and %i new photos gives %j", (used, count, expected) => {
    expect(freePhotoPositions(used, count)).toEqual(expected);
  });

  it("throws when there are not enough free positions", () => {
    expect(() => freePhotoPositions([1, 2], 2)).toThrow();
  });

  it("does not change the used positions", () => {
    const used = [2];

    freePhotoPositions(used, 1);

    expect(used).toEqual([2]);
  });
});
