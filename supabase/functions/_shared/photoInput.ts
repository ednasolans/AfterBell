// The photo a client sends to an Edge Function: base64 without the "data:"
// prefix, in a format the photo buckets accept (#187, #188).

/** Same formats and size as the photo buckets (5 MB). */
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_BASE64_CHARS = Math.ceil(IMAGE_MAX_BYTES / 3) * 4;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

export function isImageMimeType(value: unknown): value is ImageMimeType {
  return typeof value === "string" && (IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

/** A nonempty base64 string of at most 5 MB. */
export function isBase64Image(value: unknown): value is string {
  return typeof value === "string" && value.length <= IMAGE_MAX_BASE64_CHARS && BASE64.test(value);
}
