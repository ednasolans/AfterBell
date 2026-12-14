import { MAX_REVIEW_PHOTOS } from "./validation";

// The table does not allow changing a position, so the photos that stay keep
// theirs and the new ones take the lowest positions (1..MAX_REVIEW_PHOTOS)
// that are not used yet, one per new photo
export function freePhotoPositions(used: number[], count: number): number[] {
  const free: number[] = [];
  for (let position = 1; position <= MAX_REVIEW_PHOTOS; position++) {
    if (!used.includes(position)) {
      free.push(position);
    }
  }
  // The validation limits the photos, so this is only a guard
  if (count > free.length) {
    throw new Error("There are not enough free photo positions");
  }
  return free.slice(0, count);
}
