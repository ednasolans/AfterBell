import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Select } from "@/components/Select";
import type { TranslationKey } from "@/lib/i18n/i18n";
import type { ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { pickAvatarPhoto } from "../api/pickAvatarPhoto";
import {
  AVATAR_BACKGROUNDS,
  AVATAR_BACKGROUND_SWATCHES,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_SWATCHES,
  AVATAR_HAIRSTYLES,
  AVATAR_HAIRSTYLE_LABELS,
  AVATAR_SKIN_SWATCHES,
  AVATAR_SKIN_TONES,
  AVATAR_SHIRT_COLORS,
  AVATAR_SHIRT_SWATCHES,
  ROLE_HAIRSTYLES,
} from "../avatars";
import {
  FAMILY_ROLES,
  FAMILY_ROLE_LABELS,
  type FamilyProfileFormValues,
} from "../types";
import { FamilyAvatar } from "./FamilyAvatar";

type OptionsProps<T extends string> = Readonly<{
  label: TranslationKey;
  choices: readonly T[];
  selected: T;
  getLabel: (value: T) => TranslationKey;
  renderChoice: (value: T) => ReactNode;
  onSelect: (value: T) => void;
}>;

function AvatarOptions<T extends string>({
  label,
  choices,
  selected,
  getLabel,
  renderChoice,
  onSelect,
}: OptionsProps<T>) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.group}
      accessibilityRole="radiogroup"
      accessibilityLabel={t(label)}
    >
      <Text style={styles.label}>
        {t(label)} · {t(getLabel(selected))}
      </Text>
      <View style={styles.options}>
        {choices.map((choice) => (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityLabel={t(getLabel(choice))}
            accessibilityState={{ checked: choice === selected }}
            onPress={() => onSelect(choice)}
            style={[styles.choice, choice === selected && styles.selected]}
          >
            {renderChoice(choice)}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function swatch(color: string) {
  return <View style={[swatchStyle, { backgroundColor: color }]} />;
}

const swatchStyle = { width: 30, height: 30, borderRadius: 15 };

type Props = Readonly<{
  values: FamilyProfileFormValues;
  savedPhoto?: string | null;
  allowPhoto: boolean;
  onChange: (changes: Partial<FamilyProfileFormValues>) => void;
}>;

export function FamilyAvatarField({
  values,
  savedPhoto,
  allowPhoto,
  onChange,
}: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [isPicking, setIsPicking] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const hairstyle = values.avatarHairstyle ?? ROLE_HAIRSTYLES[values.role];
  const photo =
    values.avatarPhoto === undefined ? savedPhoto : values.avatarPhoto;
  const appearance = {
    background: values.avatarBackground,
    hairColor: values.avatarHairColor,
    skinTone: values.avatarSkinTone,
    shirtColor: values.avatarShirtColor,
  };

  async function choosePhoto() {
    setPhotoError(false);
    setIsPicking(true);
    try {
      const picked = await pickAvatarPhoto();
      if (picked) onChange({ avatarPhoto: picked });
    } catch {
      setPhotoError(true);
    } finally {
      setIsPicking(false);
    }
  }

  return (
    <View style={styles.editor}>
      <Select
        label={t("familyRole")}
        options={FAMILY_ROLES.map((role) => ({
          value: role,
          label: t(FAMILY_ROLE_LABELS[role]),
        }))}
        value={values.role}
        placeholder={t("familyRole")}
        onChange={(role) => onChange({ role })}
      />
      <View style={styles.preview}>
        <FamilyAvatar
          {...appearance}
          hairstyle={hairstyle}
          photo={photo}
          size={88}
        />
        {allowPhoto && (
          <View style={styles.options}>
            <Pressable
              accessibilityRole="button"
              disabled={isPicking}
              onPress={() => void choosePhoto()}
              style={styles.photoButton}
            >
              <Text style={styles.buttonText}>
                {t(photo ? "avatarChangePhoto" : "avatarAddPhoto")}
              </Text>
            </Pressable>
            {photo ? (
              <Pressable
                accessibilityRole="button"
                disabled={isPicking}
                onPress={() => {
                  setPhotoError(false);
                  onChange({ avatarPhoto: null });
                }}
                style={styles.photoButton}
              >
                <Text style={styles.buttonText}>{t("avatarRemovePhoto")}</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        {photoError && (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {t("avatarPhotoError")}
          </Text>
        )}
      </View>
      <AvatarOptions
        label="avatarHairstyle"
        choices={AVATAR_HAIRSTYLES}
        selected={hairstyle}
        getLabel={(value) => AVATAR_HAIRSTYLE_LABELS[value]}
        renderChoice={(value) => (
          <FamilyAvatar {...appearance} hairstyle={value} size={38} />
        )}
        onSelect={(avatarHairstyle) => onChange({ avatarHairstyle })}
      />
      <AvatarOptions
        label="avatarHairColor"
        choices={AVATAR_HAIR_COLORS}
        selected={values.avatarHairColor}
        getLabel={(value) => AVATAR_HAIR_SWATCHES[value].label}
        renderChoice={(value) => swatch(AVATAR_HAIR_SWATCHES[value].color)}
        onSelect={(avatarHairColor) => onChange({ avatarHairColor })}
      />
      <AvatarOptions
        label="avatarSkinTone"
        choices={AVATAR_SKIN_TONES}
        selected={values.avatarSkinTone}
        getLabel={(value) => AVATAR_SKIN_SWATCHES[value].label}
        renderChoice={(value) => swatch(AVATAR_SKIN_SWATCHES[value].color)}
        onSelect={(avatarSkinTone) => onChange({ avatarSkinTone })}
      />
      <AvatarOptions
        label="avatarShirtColor"
        choices={AVATAR_SHIRT_COLORS}
        selected={values.avatarShirtColor}
        getLabel={(value) => AVATAR_SHIRT_SWATCHES[value].label}
        renderChoice={(value) => swatch(AVATAR_SHIRT_SWATCHES[value].color)}
        onSelect={(avatarShirtColor) => onChange({ avatarShirtColor })}
      />
      <AvatarOptions
        label="avatarBackground"
        choices={AVATAR_BACKGROUNDS}
        selected={values.avatarBackground}
        getLabel={(value) => AVATAR_BACKGROUND_SWATCHES[value].label}
        renderChoice={(value) =>
          swatch(AVATAR_BACKGROUND_SWATCHES[value].color)
        }
        onSelect={(avatarBackground) => onChange({ avatarBackground })}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    editor: { gap: 14 },
    group: { gap: 5 },
    preview: { alignItems: "center", gap: 8 },
    options: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
    },
    label: { color: colors.text, fontSize: 14, fontWeight: "700" },
    choice: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderRadius: 14,
      borderColor: "transparent",
    },
    selected: { borderColor: colors.primaryDark },
    photoButton: {
      paddingHorizontal: 10,
      minHeight: 44,
      justifyContent: "center",
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
    },
    buttonText: { color: colors.primaryDark, fontWeight: "700" },
    error: { color: colors.danger, textAlign: "center" },
  });
