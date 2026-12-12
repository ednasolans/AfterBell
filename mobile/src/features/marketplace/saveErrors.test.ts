import { PHOTO_UPLOAD_ERROR } from "@/lib/photos";

import { ITEM_NOT_EDITABLE_ERROR, toSaveErrorMessage } from "./saveErrors";

describe("toSaveErrorMessage", () => {
  it("returns null when there is no error", () => {
    expect(toSaveErrorMessage(null)).toBeNull();
  });

  it.each([PHOTO_UPLOAD_ERROR, ITEM_NOT_EDITABLE_ERROR])(
    "keeps the known message %j",
    (message) => {
      expect(toSaveErrorMessage(new Error(message))).toBe(message);
    },
  );

  it("hides any other message behind a generic one", () => {
    expect(toSaveErrorMessage(new Error("permission denied"))).toBe(
      "The item could not be saved. Please try again.",
    );
  });
});
