import * as photoStorage from "@/lib/photoStorage";
import { type ItemPhoto } from "@/lib/photos";

import { MARKETPLACE_PHOTOS_BUCKET } from "../types";

// The marketplace photos are in the folder of their seller
export function photoUrl(path: string): string {
  return photoStorage.photoUrl(MARKETPLACE_PHOTOS_BUCKET, path);
}

export function removePhotos(paths: string[]): Promise<void> {
  return photoStorage.removePhotos(MARKETPLACE_PHOTOS_BUCKET, paths);
}

export function uploadNewPhotos(
  sellerId: string,
  photos: ItemPhoto[],
): Promise<photoStorage.UploadedPhotos> {
  return photoStorage.uploadNewPhotos(
    MARKETPLACE_PHOTOS_BUCKET,
    sellerId,
    photos,
  );
}
