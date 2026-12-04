// RLS rejects saving an activity that is not published (any more), or saving
// from an account that is not a customer
const NOT_SAVABLE =
  'new row violates row-level security policy for table "favourites"';

export const FAVOURITE_NOT_SAVABLE_KEY = "thisActivityCanNoLongerBeSaved";
export const FAVOURITE_GENERIC_KEY = "favouritesUpdateFailed";

// Any other error (no connection, a Postgres message) would mean nothing to the family
export function toFavouriteErrorKey(error: Error) {
  return error.message === NOT_SAVABLE
    ? FAVOURITE_NOT_SAVABLE_KEY
    : FAVOURITE_GENERIC_KEY;
}
