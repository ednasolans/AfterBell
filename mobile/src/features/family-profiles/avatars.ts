import { Constants } from "@/lib/database.types";
import type { TranslationKey } from "@/lib/i18n/i18n";
import { colors } from "@/theme/colors";

import type {
  AvatarBackground,
  AvatarHairColor,
  AvatarHairstyle,
  AvatarSkinTone,
  AvatarShirtColor,
  FamilyRole,
} from "./types";

export const {
  family_avatar_background: AVATAR_BACKGROUNDS,
  family_avatar_hair_color: AVATAR_HAIR_COLORS,
  family_avatar_hairstyle: AVATAR_HAIRSTYLES,
  family_avatar_skin_tone: AVATAR_SKIN_TONES,
  family_avatar_shirt_color: AVATAR_SHIRT_COLORS,
} = Constants.public.Enums;

export const ROLE_HAIRSTYLES: Record<FamilyRole, AvatarHairstyle> = {
  father: "side_part",
  mother: "long",
  son: "short",
  daughter: "braids",
  other: "curly",
};

type Swatch = { label: TranslationKey; color: string };

export const AVATAR_BACKGROUND_SWATCHES: Record<AvatarBackground, Swatch> = {
  lavender: { label: "avatarLavender", color: "#E8DFFD" },
  blue: { label: "avatarBlue", color: "#CFE7FA" },
  green: { label: "avatarGreen", color: "#D3EDD9" },
  peach: { label: "avatarPeach", color: "#FADBCB" },
  pink: { label: "avatarPink", color: "#F8D9E7" },
  yellow: { label: "avatarYellow", color: "#FFF0BD" },
};

export const AVATAR_HAIR_SWATCHES: Record<AvatarHairColor, Swatch> = {
  black: { label: "avatarBlack", color: "#292228" },
  brown: { label: "avatarBrown", color: "#68422F" },
  blonde: { label: "avatarBlonde", color: "#D8A94F" },
  red: { label: "avatarRedHair", color: "#A7452A" },
  gray: { label: "avatarGray", color: "#ABA6AF" },
};

export const AVATAR_SKIN_SWATCHES: Record<AvatarSkinTone, Swatch> = {
  very_light: { label: "avatarVeryLight", color: "#F6D6C1" },
  light: { label: "avatarLight", color: "#EFBF9D" },
  medium_light: { label: "avatarMediumLight", color: "#DDA47F" },
  medium: { label: "avatarMedium", color: "#B97853" },
  medium_dark: { label: "avatarMediumDark", color: "#8C543A" },
  dark: { label: "avatarDark", color: "#623B2D" },
};

export const AVATAR_SHIRT_SWATCHES: Record<AvatarShirtColor, Swatch> = {
  turquoise: { label: "avatarTurquoise", color: colors.primary },
  purple: { label: "avatarPurple", color: "#625D91" },
  blue: { label: "avatarBlue", color: "#3478B9" },
  green: { label: "avatarGreen", color: "#38866F" },
  pink: { label: "avatarPink", color: "#CA6795" },
  red: { label: "avatarRed", color: "#BD454D" },
  yellow: { label: "avatarYellow", color: "#E0AD37" },
};

export const AVATAR_HAIRSTYLE_LABELS: Record<AvatarHairstyle, TranslationKey> =
  {
    short: "avatarShort",
    side_part: "avatarSidePart",
    bob: "avatarBob",
    long: "avatarLong",
    curly: "avatarCurly",
    bun: "avatarBun",
    ponytail: "avatarPonytail",
    braids: "avatarBraids",
    mohawk: "avatarMohawk",
    shaved: "avatarShaved",
  };

// Position and size in a 100 × 100 portrait. Back layers sit behind the face.
type HairShape = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  rotation?: number,
];

export const AVATAR_HAIR_SHAPES: Record<
  AvatarHairstyle,
  { back: readonly HairShape[]; front: readonly HairShape[] }
> = {
  short: {
    back: [[23, 17, 54, 45, 24]],
    front: [[26, 18, 48, 18, 9]],
  },
  side_part: {
    back: [[22, 17, 56, 48, 26]],
    front: [
      [23, 20, 36, 16, 8, -24],
      [53, 22, 25, 16, 8, 24],
    ],
  },
  bob: {
    back: [[18, 17, 64, 59, 22]],
    front: [
      [22, 21, 56, 19, 9],
      [19, 29, 10, 36, 5],
      [71, 29, 10, 36, 5],
    ],
  },
  long: {
    back: [[18, 15, 64, 75, 23]],
    front: [
      [23, 18, 31, 16, 8, -25],
      [47, 19, 31, 16, 8, 25],
    ],
  },
  curly: {
    back: [
      [20, 16, 60, 53, 27],
      [13, 30, 21, 29, 11],
      [65, 30, 22, 29, 11],
    ],
    front: [
      [18, 21, 22, 21, 11],
      [33, 14, 22, 22, 11],
      [48, 14, 22, 22, 11],
      [62, 21, 22, 21, 11],
    ],
  },
  bun: {
    back: [
      [37, 5, 26, 24, 13],
      [22, 19, 56, 43, 26],
    ],
    front: [[25, 21, 50, 16, 8]],
  },
  ponytail: {
    back: [
      [64, 23, 23, 58, 12, 14],
      [23, 17, 54, 49, 25],
    ],
    front: [[24, 21, 52, 16, 8, -10]],
  },
  braids: {
    back: [
      [21, 17, 58, 48, 25],
      [16, 42, 14, 20, 7],
      [15, 56, 13, 18, 7],
      [16, 70, 11, 14, 5],
      [70, 42, 14, 20, 7],
      [72, 56, 13, 18, 7],
      [73, 70, 11, 14, 5],
    ],
    front: [
      [23, 22, 29, 14, 7, -19],
      [48, 22, 29, 14, 7, 19],
    ],
  },
  mohawk: {
    back: [[39, 9, 23, 36, 12, 9]],
    front: [[39, 10, 22, 24, 10, 9]],
  },
  shaved: { back: [], front: [] },
};
