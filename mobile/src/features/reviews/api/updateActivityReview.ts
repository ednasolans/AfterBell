import { removePhotos, uploadNewPhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

import { freePhotoPositions } from "../photoPositions";
import { REVIEW_NOT_EDITABLE_ERROR } from "../reviewErrors";
import { type ActivityReviewForm, REVIEW_PHOTOS_BUCKET } from "../types";
import { insertReviewPhotoRows } from "./insertReviewPhotoRows";
import { toActivityReviewFields } from "./toActivityReviewFields";

export type UpdateActivityReviewInput = {
  reviewId: string;
  form: ActivityReviewForm;
  // Paths saved in the review before this change, to delete the removed ones
  previousPhotos: string[];
};

async function deletePhotoRows(reviewId: string, paths: string[]) {
  const { error } = await supabase
    .from("activity_review_photos")
    .delete()
    .eq("review_id", reviewId)
    .in("storage_path", paths);
  if (error) {
    throw new Error(error.message);
  }
}

async function fetchUsedPositions(reviewId: string): Promise<number[]> {
  const { data, error } = await supabase
    .from("activity_review_photos")
    .select("position")
    .eq("review_id", reviewId);
  if (error) {
    throw new Error(error.message);
  }
  return data.map((row) => row.position);
}

// The photos that stay keep their position and the new ones take the free
// ones, because the table does not allow changing a position. After editing,
// the order may differ from the one in the editor.
export async function updateActivityReview({
  reviewId,
  form,
  previousPhotos,
}: UpdateActivityReviewInput): Promise<void> {
  const fields = toActivityReviewFields(form);
  const { data, error } = await supabase
    .from("activity_reviews")
    .update(fields)
    .eq("id", reviewId)
    .select("id");
  if (error) {
    throw new Error(error.message);
  }
  // RLS does not fail on someone else's review: it changes 0 rows
  if (data.length === 0) {
    throw new Error(REVIEW_NOT_EDITABLE_ERROR);
  }

  const kept = new Set(
    form.photos.flatMap((photo) =>
      photo.kind === "saved" ? [photo.path] : [],
    ),
  );
  const removed = previousPhotos.filter((path) => !kept.has(path));
  if (removed.length > 0) {
    await deletePhotoRows(reviewId, removed);
  }

  const newPhotos = form.photos.filter((photo) => photo.kind === "new");
  if (newPhotos.length > 0) {
    const positions = freePhotoPositions(
      await fetchUsedPositions(reviewId),
      newPhotos.length,
    );
    const { paths, uploaded } = await uploadNewPhotos(
      REVIEW_PHOTOS_BUCKET,
      reviewId,
      newPhotos,
    );
    try {
      await insertReviewPhotoRows(reviewId, paths, positions);
    } catch (photoError) {
      await removePhotos(REVIEW_PHOTOS_BUCKET, uploaded);
      throw photoError;
    }
  }

  // Only once no row points to them
  await removePhotos(REVIEW_PHOTOS_BUCKET, removed);
}
