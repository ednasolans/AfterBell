import { supabase } from "@/lib/supabase";

// Saves the rows of photos already uploaded; positions[i] is the position of paths[i]
export async function insertReviewPhotoRows(
  reviewId: string,
  paths: string[],
  positions: number[],
): Promise<void> {
  if (paths.length === 0) {
    return;
  }
  const { error } = await supabase.from("activity_review_photos").insert(
    paths.map((storagePath, index) => ({
      review_id: reviewId,
      storage_path: storagePath,
      position: positions[index],
    })),
  );
  if (error) {
    throw new Error(error.message);
  }
}
