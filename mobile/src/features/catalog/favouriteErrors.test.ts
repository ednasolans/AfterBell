import {
  FAVOURITE_GENERIC_KEY,
  FAVOURITE_NOT_SAVABLE_KEY,
  toFavouriteErrorKey,
} from "./favouriteErrors";

describe("toFavouriteErrorKey", () => {
  it("explains that an activity that is no longer published cannot be saved", () => {
    expect(
      toFavouriteErrorKey(
        new Error(
          'new row violates row-level security policy for table "favourites"',
        ),
      ),
    ).toBe(FAVOURITE_NOT_SAVABLE_KEY);
  });

  it("hides any other error behind a generic message", () => {
    expect(toFavouriteErrorKey(new Error("Network request failed"))).toBe(
      FAVOURITE_GENERIC_KEY,
    );
  });
});
