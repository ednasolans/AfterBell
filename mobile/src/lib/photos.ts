// The only formats the photo buckets accept
export const PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];

// A photo already in the bucket, identified by its path
export type SavedPhoto = { kind: "saved"; path: string };
// A photo picked on the phone, not uploaded yet
export type NewPhoto = { kind: "new"; uri: string; mimeType: PhotoMimeType };
export type ItemPhoto = SavedPhoto | NewPhoto;

// The message of the error thrown when a photo cannot be uploaded: it
// identifies the error, the text for the user is translated by each feature
export const PHOTO_UPLOAD_ERROR = "The photos could not be uploaded";

// A new version of a photo picked on the phone (#188), or why there is none
export type PhotoEdit = { photo: NewPhoto } | { message: string };
