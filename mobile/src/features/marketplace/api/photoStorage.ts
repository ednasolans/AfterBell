import { randomUUID } from "expo-crypto";

import { supabase } from "@/lib/supabase";

import { PHOTO_UPLOAD_ERROR } from "../saveErrors";
import { type ItemPhoto, type NewPhoto, type PhotoMimeType } from "../types";

export const MARKETPLACE_PHOTOS_BUCKET = "marketplace-photos";

const EXTENSIONS: Record<PhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Random names: the bucket is public and cannot be listed, so a photo is only
// reachable by someone who knows its path (docs/decisions/database.md)
function newPhotoPath(sellerId: string, mimeType: PhotoMimeType): string {
  return `${sellerId}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
}

// The URL to show a saved photo. The bucket is public: no signed URL needed.
export function photoUrl(path: string): string {
  return supabase.storage.from(MARKETPLACE_PHOTOS_BUCKET).getPublicUrl(path)
    .data.publicUrl;
}

async function uploadPhoto(sellerId: string, photo: NewPhoto): Promise<string> {
  const path = newPhotoPath(sellerId, photo.mimeType);
  // React Native cannot upload a Blob to Supabase: send the bytes
  const body = await fetch(photo.uri).then((response) =>
    response.arrayBuffer(),
  );
  // No upsert: there is no update policy, every photo gets a new name
  const { error } = await supabase.storage
    .from(MARKETPLACE_PHOTOS_BUCKET)
    .upload(path, body, { contentType: photo.mimeType });
  if (error) {
    throw new Error(PHOTO_UPLOAD_ERROR);
  }
  return path;
}

// Best effort: if this fails, the files stay in the bucket and the original
// error is the one reported (see "Pending" in docs/features/marketplace.md)
export async function removePhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) {
    return;
  }
  await supabase.storage.from(MARKETPLACE_PHOTOS_BUCKET).remove(paths);
}

export type UploadedPhotos = {
  // The path of every photo of the form, in the same order
  paths: string[];
  // Only the files uploaded now, to delete them if saving the item fails
  uploaded: string[];
};

// Uploads the new photos one by one, so that if one fails, the ones already
// uploaded are deleted
export async function uploadNewPhotos(
  sellerId: string,
  photos: ItemPhoto[],
): Promise<UploadedPhotos> {
  const paths: string[] = [];
  const uploaded: string[] = [];
  for (const photo of photos) {
    if (photo.kind === "saved") {
      paths.push(photo.path);
      continue;
    }
    try {
      const path = await uploadPhoto(sellerId, photo);
      paths.push(path);
      uploaded.push(path);
    } catch (error) {
      await removePhotos(uploaded);
      throw error;
    }
  }
  return { paths, uploaded };
}
