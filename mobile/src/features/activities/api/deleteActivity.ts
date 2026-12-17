import { ACTIVITY_PHOTOS_BUCKET } from "@/lib/activityPhoto";
import { removePhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

export async function deleteActivity(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("activities")
    .delete()
    .eq("id", id)
    .select("id, photo_path");
  if (error) {
    throw new Error(error.message);
  }
  // RLS does not fail when the row belongs to someone else: it deletes 0 rows
  if (data.length === 0) {
    throw new Error("The activity does not exist or you cannot delete it");
  }
  // Best effort, once the activity is gone (#258)
  const photos = data.flatMap(({ photo_path }) =>
    photo_path ? [photo_path] : [],
  );
  await removePhotos(ACTIVITY_PHOTOS_BUCKET, photos);
}
