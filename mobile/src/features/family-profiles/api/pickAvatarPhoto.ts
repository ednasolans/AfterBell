import * as ImagePicker from "expo-image-picker";

import { toDataUri } from "@/lib/photoData";

const MAX_AVATAR_LENGTH = 1048576; // Same limit as family_profiles_avatar_photo_valid

export async function pickAvatarPhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.55,
    base64: true,
  });
  if (result.canceled) return null;

  const base64 = result.assets[0]?.base64 ?? "";
  const mimeType = base64.startsWith("/9j/")
    ? "image/jpeg"
    : base64.startsWith("iVBORw0KGgo")
      ? "image/png"
      : /^UklGR.{6}XRUJQ/.test(base64)
        ? "image/webp"
        : null;

  if (!mimeType) throw new Error("Unsupported avatar image");

  const photo = toDataUri(mimeType, base64);
  if (photo.length > MAX_AVATAR_LENGTH)
    throw new Error("Avatar image is too large");

  return photo;
}
