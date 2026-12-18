import { Constants, type Database } from "@/lib/database.types";
import { ACTIVITY_CATEGORIES } from "@/lib/activityCategories";

export type FamilyProfile =
  Database["public"]["Tables"]["family_profiles"]["Row"];

export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export type FamilyRole = FamilyProfile["role"];
export type AvatarHairstyle = NonNullable<FamilyProfile["avatar_hairstyle"]>;
export type AvatarHairColor = FamilyProfile["avatar_hair_color"];
export type AvatarBackground = FamilyProfile["avatar_background"];
export type AvatarSkinTone = FamilyProfile["avatar_skin_tone"];
export type AvatarShirtColor = FamilyProfile["avatar_shirt_color"];
export const FAMILY_ROLES = Constants.public.Enums.family_profile_role;

export const FAMILY_ROLE_LABELS = {
  father: "familyRoleFather",
  mother: "familyRoleMother",
  son: "familyRoleSon",
  daughter: "familyRoleDaughter",
  other: "familyRoleOther",
} as const satisfies Record<FamilyRole, string>;

export type FamilyProfileFormValues = {
  firstName: string;
  // ISO date (YYYY-MM-DD), or null until it is chosen
  dateOfBirth: string | null;
  interests: ActivityCategory[];
  role: FamilyRole;
  avatarHairstyle: AvatarHairstyle | null;
  avatarHairColor: AvatarHairColor;
  avatarBackground: AvatarBackground;
  avatarSkinTone: AvatarSkinTone;
  avatarShirtColor: AvatarShirtColor;
  // Undefined leaves the saved photo alone. Null removes it.
  avatarPhoto?: string | null;
};

export const EMPTY_FAMILY_PROFILE_FORM: FamilyProfileFormValues = {
  firstName: "",
  dateOfBirth: null,
  interests: [],
  role: "other",
  avatarHairstyle: null,
  avatarHairColor: "brown",
  avatarBackground: "lavender",
  avatarSkinTone: "medium_light",
  avatarShirtColor: "turquoise",
};
