import * as ImagePicker from "expo-image-picker";

import { PHOTO_MIME_TYPES, type NewPhoto, type PhotoMimeType } from "./types";

// Same limit as the bucket marketplace-photos
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
// Smaller files upload faster and stay under the limit
const PHOTO_QUALITY = 0.7;

export const REJECTED_PHOTOS_MESSAGE =
  "Some photos were not added: use JPEG, PNG or WebP photos of up to 5 MB.";
export const CAMERA_DENIED_MESSAGE =
  "Allow access to the camera to take a photo.";

export type PickResult = {
  photos: NewPhoto[];
  // Why some photos were not added, or null
  message: string | null;
};

const EMPTY_RESULT: PickResult = { photos: [], message: null };

function isPhotoMimeType(value: string): value is PhotoMimeType {
  return (PHOTO_MIME_TYPES as readonly string[]).includes(value);
}

// The picker may not know the type: then the extension of the file decides
function toPhotoMimeType(
  asset: ImagePicker.ImagePickerAsset,
): PhotoMimeType | null {
  if (asset.mimeType && isPhotoMimeType(asset.mimeType)) {
    return asset.mimeType;
  }
  const extension = /\.(\w+)$/.exec(asset.uri)?.[1]?.toLowerCase();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return null;
}

// Keeps the photos the bucket accepts; the rest are reported in `message`
export function toNewPhotos(
  assets: ImagePicker.ImagePickerAsset[],
): PickResult {
  const photos: NewPhoto[] = [];
  for (const asset of assets) {
    const mimeType = toPhotoMimeType(asset);
    const isTooBig = (asset.fileSize ?? 0) > MAX_PHOTO_BYTES;
    if (mimeType !== null && !isTooBig) {
      photos.push({ kind: "new", uri: asset.uri, mimeType });
    }
  }
  const message =
    photos.length < assets.length ? REJECTED_PHOTOS_MESSAGE : null;
  return { photos, message };
}

function toPickResult(result: ImagePicker.ImagePickerResult): PickResult {
  return result.canceled ? EMPTY_RESULT : toNewPhotos(result.assets);
}

// Choosing from the library needs no permission
export async function pickFromLibrary(limit: number): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: PHOTO_QUALITY,
    // iOS: HEIC photos are converted to JPEG, which the bucket accepts
    preferredAssetRepresentationMode:
      ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  return toPickResult(result);
}

export async function takePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return { photos: [], message: CAMERA_DENIED_MESSAGE };
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    quality: PHOTO_QUALITY,
  });
  return toPickResult(result);
}
