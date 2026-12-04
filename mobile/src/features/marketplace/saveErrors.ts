import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// The messages of the errors thrown by the api: they identify the error.
// The text for the user is translated in toSaveErrorMessage.
export const PHOTO_UPLOAD_ERROR = "The photos could not be uploaded";
export const ITEM_NOT_EDITABLE_ERROR =
  "The item does not exist or you cannot edit it";

const KNOWN_SAVE_ERROR_KEYS = new Map<string, TranslationKey>([
  [PHOTO_UPLOAD_ERROR, "photosCouldNotBeUploaded"],
  [ITEM_NOT_EDITABLE_ERROR, "itemNotEditable"],
]);

export function toSaveErrorMessage(error: Error | null): string | null {
  if (!error) {
    return null;
  }
  return tr(KNOWN_SAVE_ERROR_KEYS.get(error.message) ?? "itemCouldNotBeSaved");
}
