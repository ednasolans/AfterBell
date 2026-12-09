import { removePhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

import { REVIEW_NOT_EDITABLE_ERROR } from "../reviewErrors";
import { REVIEW_PHOTOS_BUCKET } from "../types";

// Deleting the review deletes its photo rows but not its files, and once the
// review is gone the storage policy no longer lets its author delete them:
// the files are removed first. Their paths are read from the database, so
// they are the ones saved at this moment.
export async function deleteActivityReview(reviewId: string): Promise<void> {
  const photos = await supabase
    .from("activity_review_photos")
    .select("storage_path")
    .eq("review_id", reviewId);
  if (photos.error) {
    throw new Error(photos.error.message);
  }
  // Best effort: see removePhotos
  await removePhotos(
    REVIEW_PHOTOS_BUCKET,
    photos.data.map((row) => row.storage_path),
  );

  const { data, error } = await supabase
    .from("activity_reviews")
    .delete()
    .eq("id", reviewId)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  // RLS does not fail on someone else's review: it deletes 0 rows
  if (data.length === 0) {
    throw new Error(REVIEW_NOT_EDITABLE_ERROR);
  }
}
