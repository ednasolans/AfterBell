import { activityImage } from "@/lib/activityVisuals";
import { photoUrl } from "@/lib/photoStorage";

// Public bucket of the activity photos, in a folder per provider (#258)
export const ACTIVITY_PHOTOS_BUCKET = "activity-photos";

type WithPhoto = { category: string; photoPath: string | null };

// The photo chosen by the provider, or the image of the category when the
// activity has none
export function activityPhoto({ category, photoPath }: WithPhoto): string {
  return photoPath
    ? photoUrl(ACTIVITY_PHOTOS_BUCKET, photoPath)
    : activityImage(category);
}
