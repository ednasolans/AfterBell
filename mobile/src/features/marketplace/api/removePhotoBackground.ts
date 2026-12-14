import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import { toDataUri } from "@/lib/photoData";
import { type NewPhoto, type PhotoEdit } from "@/lib/photos";
import { supabase } from "@/lib/supabase";

import { readAsBase64 } from "./generateListingFromPhoto";

export type BackgroundResult =
  | { status: "READY"; photo: NewPhoto }
  | { status: "RATE_LIMITED" | "UNAVAILABLE" };

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

// Anything the app does not understand is UNAVAILABLE: the original stays
export function toBackgroundResult(data: unknown): BackgroundResult {
  const body = (data ?? {}) as { status?: unknown; image?: unknown };
  if (
    body.status === "READY" &&
    typeof body.image === "string" &&
    BASE64.test(body.image)
  ) {
    return {
      status: "READY",
      photo: {
        kind: "new",
        uri: toDataUri("image/png", body.image),
        mimeType: "image/png",
      },
    };
  }
  return {
    status: body.status === "RATE_LIMITED" ? "RATE_LIMITED" : "UNAVAILABLE",
  };
}

// Sends the photo to the Edge Function, which calls the rembg server (#188).
// A failure is UNAVAILABLE: the seller keeps the original photo.
export async function removePhotoBackground(
  photo: NewPhoto,
): Promise<BackgroundResult> {
  try {
    const image = await readAsBase64(photo.uri);
    const { data, error } = await supabase.functions.invoke(
      "remove-photo-background",
      { body: { image, mimeType: photo.mimeType } },
    );
    return error ? { status: "UNAVAILABLE" } : toBackgroundResult(data);
  } catch {
    return { status: "UNAVAILABLE" };
  }
}

const FAILURE_KEYS: Record<
  Exclude<BackgroundResult["status"], "READY">,
  TranslationKey
> = {
  RATE_LIMITED: "backgroundRemovalRateLimited",
  UNAVAILABLE: "backgroundRemovalUnavailable",
};

// For PhotosEditor: the new photo, or the reason in the language of the app
export async function photoWithoutBackground(
  photo: NewPhoto,
): Promise<PhotoEdit> {
  const result = await removePhotoBackground(photo);
  return result.status === "READY"
    ? { photo: result.photo }
    : { message: tr(FAILURE_KEYS[result.status]) };
}
