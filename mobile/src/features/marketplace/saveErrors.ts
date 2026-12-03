export const PHOTO_UPLOAD_ERROR = "The photos could not be uploaded";
export const ITEM_NOT_EDITABLE_ERROR =
  "The item does not exist or you cannot edit it";

const KNOWN_SAVE_ERRORS = [PHOTO_UPLOAD_ERROR, ITEM_NOT_EDITABLE_ERROR];
const GENERIC_SAVE_ERROR = "The item could not be saved. Please try again.";

export function toSaveErrorMessage(error: Error | null): string | null {
  if (!error) {
    return null;
  }
  return KNOWN_SAVE_ERRORS.includes(error.message)
    ? error.message
    : GENERIC_SAVE_ERROR;
}
