import { removePhotos, uploadNewPhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

import { freePhotoPositions } from "../photoPositions";
import { type ActivityReviewForm, REVIEW_PHOTOS_BUCKET } from "../types";
import { insertReviewPhotoRows } from "./insertReviewPhotoRows";
import { toActivityReviewFields } from "./toActivityReviewFields";

export type CreateActivityReviewInput = {
  activityId: string;
  form: ActivityReviewForm;
};

// The photos go in the folder of the review, so the review is saved first.
// Returns the id of the new review.
export async function createActivityReview({
  activityId,
  form,
}: CreateActivityReviewInput): Promise<string> {
  // Before saving anything: it throws if the form was not validated
  const fields = toActivityReviewFields(form);
  // The trigger prepare_activity_review fills family_group_id, but the generated
  // type requires it (the column has no default): hence the cast
  const { data, error } = await supabase
    .from("activity_reviews")
    .insert({ activity_id: activityId, ...fields } as never)
    .select("id")
    .single();
  if (error) {
    throw new Error(error.message);
  }
  const reviewId = data.id;

  if (form.photos.length === 0) {
    return reviewId;
  }
  let uploaded: string[] = [];
  try {
    const result = await uploadNewPhotos(
      REVIEW_PHOTOS_BUCKET,
      reviewId,
      form.photos,
    );
    uploaded = result.uploaded;
    await insertReviewPhotoRows(
      reviewId,
      result.paths,
      freePhotoPositions([], result.paths.length),
    );
  } catch (photoError) {
    // The review must not stay half saved: remove its files and the review
    await removePhotos(REVIEW_PHOTOS_BUCKET, uploaded);
    await supabase.from("activity_reviews").delete().eq("id", reviewId);
    throw photoError;
  }
  return reviewId;
}
