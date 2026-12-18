import { ACTIVITY_PHOTOS_BUCKET } from "@/lib/activityPhoto";
import { currentUserId } from "@/lib/currentUserId";
import { removePhotos, uploadNewPhotos } from "@/lib/photoStorage";
import { supabase } from "@/lib/supabase";

import { type ActivityForm } from "../types";
import { toActivityInsert } from "./toActivityInsert";

// Uploads a new photo first: the activity needs its path. If saving fails, the
// photo just uploaded is deleted; if it works, the photo it replaced is
// deleted (#258).
export async function saveActivity(
  id: string | null,
  form: ActivityForm,
  // The photo saved in the activity before this change
  previousPhotoPath: string | null = null,
): Promise<void> {
  // Before uploading anything: it throws if the form was not validated
  const activity = toActivityInsert(form);
  // The photos go in the folder of the provider; only needed to upload one
  const hasNewPhoto = form.photos.some((photo) => photo.kind === "new");
  const folder = hasNewPhoto ? await currentUserId() : "";
  const { paths, uploaded } = await uploadNewPhotos(
    ACTIVITY_PHOTOS_BUCKET,
    folder,
    form.photos,
  );
  const photoPath = paths[0] ?? null;

  const { error } = await supabase.rpc("save_activity_with_languages", {
    ...(id === null ? {} : { p_activity_id: id }),
    p_activity: { ...activity, photo_path: photoPath },
    p_languages:
      form.category === "language"
        ? form.languages.map(({ language, level }) => ({
            language: language.trim(),
            level: level.trim(),
          }))
        : [],
  });
  if (error) {
    await removePhotos(ACTIVITY_PHOTOS_BUCKET, uploaded);
    throw new Error(error.message);
  }
  // Only once the activity no longer points to it
  if (previousPhotoPath !== null && previousPhotoPath !== photoPath) {
    await removePhotos(ACTIVITY_PHOTOS_BUCKET, [previousPhotoPath]);
  }
}
