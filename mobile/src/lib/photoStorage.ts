import { randomUUID } from "expo-crypto";

import { readPhotoBytes } from "@/lib/photoData";
import { supabase } from "@/lib/supabase";

import {
  PHOTO_UPLOAD_ERROR,
  type ItemPhoto,
  type NewPhoto,
  type PhotoMimeType,
} from "@/lib/photos";

const EXTENSIONS: Record<PhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Random names: the bucket is public and cannot be listed, so a photo is only
// reachable by someone who knows its path (docs/decisions/database.md)
function newPhotoPath(folder: string, mimeType: PhotoMimeType): string {
  return `${folder}/${randomUUID()}.${EXTENSIONS[mimeType]}`;
}

// The URL to show a saved photo. The bucket is public: no signed URL needed.
export function photoUrl(bucket: string, path: string): string {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

async function uploadPhoto(
  bucket: string,
  folder: string,
  photo: NewPhoto,
): Promise<string> {
  const path = newPhotoPath(folder, photo.mimeType);
  // React Native cannot upload a Blob to Supabase: send the bytes
  const body = await readPhotoBytes(photo.uri);
  // No upsert: there is no update policy, every photo gets a new name
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, body, { contentType: photo.mimeType });
  if (error) {
    throw new Error(PHOTO_UPLOAD_ERROR);
  }
  return path;
}

// Best effort: if this fails, the files stay in the bucket and the original
// error is the one reported (see "Pending" in docs/features/marketplace.md)
export async function removePhotos(
  bucket: string,
  paths: string[],
): Promise<void> {
  if (paths.length === 0) {
    return;
  }
  await supabase.storage.from(bucket).remove(paths);
}

export type UploadedPhotos = {
  // The path of every photo of the form, in the same order
  paths: string[];
  // Only the files uploaded now, to delete them if saving the row that uses them fails
  uploaded: string[];
};

// Uploads the new photos at the same time and waits for all of them, so that if
// one fails, the ones that did upload are deleted
export async function uploadNewPhotos(
  bucket: string,
  folder: string,
  photos: ItemPhoto[],
): Promise<UploadedPhotos> {
  const results = await Promise.allSettled(
    photos.map(async (photo) =>
      photo.kind === "saved" ? photo.path : uploadPhoto(bucket, folder, photo),
    ),
  );
  const paths: string[] = [];
  const uploaded: string[] = [];
  let failure: PromiseRejectedResult | undefined;
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      failure ??= result;
      return;
    }
    paths.push(result.value);
    if (photos[index].kind === "new") {
      uploaded.push(result.value);
    }
  });
  if (failure) {
    await removePhotos(bucket, uploaded);
    throw failure.reason;
  }
  return { paths, uploaded };
}
