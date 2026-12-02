import * as ImagePicker from "expo-image-picker";

import {
  CAMERA_DENIED_MESSAGE,
  MAX_PHOTO_BYTES,
  pickFromLibrary,
  REJECTED_PHOTOS_MESSAGE,
  takePhoto,
} from "./photoPicker";

jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: "compatible" },
}));

function asset(overrides: Partial<ImagePicker.ImagePickerAsset> = {}) {
  return {
    uri: "file:///photo.jpg",
    width: 1,
    height: 1,
    mimeType: "image/jpeg",
    fileSize: 1000,
    ...overrides,
  } as ImagePicker.ImagePickerAsset;
}

function pickedAssets(...assets: ImagePicker.ImagePickerAsset[]) {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets,
  });
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("pickFromLibrary", () => {
  it.each(["image/jpeg", "image/png", "image/webp"] as const)(
    "accepts %s photos",
    async (mimeType) => {
      pickedAssets(asset({ mimeType }));

      const result = await pickFromLibrary(5);

      expect(result).toEqual({
        photos: [{ kind: "new", uri: "file:///photo.jpg", mimeType }],
        message: null,
      });
    },
  );

  it("rejects other formats and says so", async () => {
    pickedAssets(asset({ mimeType: "image/heic", uri: "file:///a.heic" }));

    expect(await pickFromLibrary(5)).toEqual({
      photos: [],
      message: REJECTED_PHOTOS_MESSAGE,
    });
  });

  it("uses the extension when the type is unknown", async () => {
    pickedAssets(
      asset({ mimeType: undefined, uri: "file:///A.JPG" }),
      asset({ mimeType: undefined, uri: "file:///b.jpeg" }),
      asset({ mimeType: undefined, uri: "file:///c.png" }),
      asset({ mimeType: undefined, uri: "file:///d.webp" }),
      asset({ mimeType: undefined, uri: "file:///e.gif" }),
    );

    const { photos, message } = await pickFromLibrary(5);

    expect(photos.map((photo) => photo.mimeType)).toEqual([
      "image/jpeg",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(message).toBe(REJECTED_PHOTOS_MESSAGE);
  });

  it("accepts a photo of exactly 5 MB and rejects one more byte", async () => {
    pickedAssets(
      asset({ fileSize: MAX_PHOTO_BYTES }),
      asset({ fileSize: MAX_PHOTO_BYTES + 1 }),
    );

    const { photos, message } = await pickFromLibrary(5);

    expect(photos).toHaveLength(1);
    expect(message).toBe(REJECTED_PHOTOS_MESSAGE);
  });

  it("accepts a photo of unknown size", async () => {
    pickedAssets(asset({ fileSize: undefined }));

    expect((await pickFromLibrary(5)).photos).toHaveLength(1);
  });

  it("limits the selection and converts HEIC photos", async () => {
    pickedAssets(asset());

    await pickFromLibrary(3);

    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        selectionLimit: 3,
        allowsMultipleSelection: true,
        preferredAssetRepresentationMode: "compatible",
      }),
    );
  });

  it("returns nothing when the user cancels", async () => {
    jest
      .mocked(ImagePicker.launchImageLibraryAsync)
      .mockResolvedValue({ canceled: true, assets: null });

    expect(await pickFromLibrary(3)).toEqual({ photos: [], message: null });
  });
});

describe("takePhoto", () => {
  it("does not open the camera without permission", async () => {
    jest
      .mocked(ImagePicker.requestCameraPermissionsAsync)
      .mockResolvedValue({ granted: false } as ImagePicker.PermissionResponse);

    expect(await takePhoto()).toEqual({
      photos: [],
      message: CAMERA_DENIED_MESSAGE,
    });
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it("returns the photo taken", async () => {
    jest
      .mocked(ImagePicker.requestCameraPermissionsAsync)
      .mockResolvedValue({ granted: true } as ImagePicker.PermissionResponse);
    jest
      .mocked(ImagePicker.launchCameraAsync)
      .mockResolvedValue({ canceled: false, assets: [asset()] });

    expect(await takePhoto()).toEqual({
      photos: [
        { kind: "new", uri: "file:///photo.jpg", mimeType: "image/jpeg" },
      ],
      message: null,
    });
  });
});
