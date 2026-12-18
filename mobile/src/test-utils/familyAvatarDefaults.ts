import type { FamilyProfile } from "@/features/family-profiles/types";

export const familyAvatarDefaults = {
  role: "other",
  avatar_hairstyle: null,
  avatar_hair_color: "brown",
  avatar_background: "lavender",
  avatar_skin_tone: "medium_light",
  avatar_shirt_color: "turquoise",
  avatar_photo: null,
} as const satisfies Partial<FamilyProfile>;
