import * as ImagePicker from "expo-image-picker";

import { pickAvatarPhoto } from "./pickAvatarPhoto";

jest.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: jest.fn(),
}));

const openLibrary = jest.mocked(ImagePicker.launchImageLibraryAsync);

function pick(base64: string | null) {
  openLibrary.mockResolvedValue({
    canceled: false,
    assets: [{ uri: "file:///avatar", width: 100, height: 100, base64 }],
  });
}

it("leaves the photo unchanged when the picker is cancelled", async () => {
  openLibrary.mockResolvedValue({ canceled: true, assets: null });
  await expect(pickAvatarPhoto()).resolves.toBeNull();
});

it.each([
  ["/9j/AAAA", "image/jpeg"],
  ["iVBORw0KGgo=", "image/png"],
  ["UklGRiIAAABXRUJQVlA4", "image/webp"],
])("prepares a supported photo for saving", async (base64, mimeType) => {
  pick(base64);
  await expect(pickAvatarPhoto()).resolves.toBe(
    `data:${mimeType};base64,${base64}`,
  );
  expect(openLibrary).toHaveBeenLastCalledWith(
    expect.objectContaining({
      allowsEditing: true,
      aspect: [1, 1],
      base64: true,
    }),
  );
});

it("rejects unsupported and oversized photos", async () => {
  pick(null);
  await expect(pickAvatarPhoto()).rejects.toThrow("Unsupported avatar image");
  pick(`/9j/${"A".repeat(1048576)}`);
  await expect(pickAvatarPhoto()).rejects.toThrow("Avatar image is too large");
});
