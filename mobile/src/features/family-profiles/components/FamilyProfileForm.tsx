import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { useTranslation } from "react-i18next";
import { useState } from "react";

import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { DateField } from "@/components/DateField";
import { ACTIVITY_CATEGORIES } from "@/lib/activityCategories";
import { toIsoDate } from "@/lib/dates";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  EMPTY_FAMILY_PROFILE_FORM,
  type ActivityCategory,
  type FamilyProfileFormValues,
} from "../types";

import { hasFamilyProfileErrors, validateFamilyProfile } from "../validation";
import { FamilyAvatarField } from "./FamilyAvatarField";

type Props = Readonly<{
  initialValues?: FamilyProfileFormValues;
  savedPhoto?: string | null;
  allowPhoto?: boolean;
  onSave: (values: FamilyProfileFormValues) => Promise<void>;
  isSaving: boolean;
  saveError?: string;
}>;

export function FamilyProfileForm({
  initialValues = EMPTY_FAMILY_PROFILE_FORM,
  savedPhoto,
  allowPhoto = false,
  onSave,
  isSaving,
  saveError,
}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { label: categoryLabel } = useCategoryLabels();
  const [values, setValues] = useState<FamilyProfileFormValues>(initialValues);

  const [submitted, setSubmitted] = useState(false);

  const errors = submitted ? validateFamilyProfile(values) : {};

  function toggleInterest(interest: ActivityCategory) {
    setValues((previous) => {
      const selected = previous.interests.includes(interest);

      return {
        ...previous,
        interests: selected
          ? previous.interests.filter((item) => item !== interest)
          : [...previous.interests, interest],
      };
    });
  }

  async function handleSave() {
    if (isSaving) return;

    setSubmitted(true);

    const validationErrors = validateFamilyProfile(values);

    if (hasFamilyProfileErrors(validationErrors)) {
      return;
    }

    await onSave(values);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>{t("familyProfileEyebrow")}</Text>
      <Text style={styles.title}>{t("tellUsAboutThem")}</Text>
      <Text style={styles.subtitle}>{t("weLlUseThisToSuggestActivities")}</Text>

      <Text style={styles.label}>{t("firstName")}</Text>

      <TextInput
        accessibilityLabel={t("firstName")}
        placeholder={t("enterFirstName")}
        style={styles.input}
        value={values.firstName}
        onChangeText={(firstName) =>
          setValues((previous) => ({
            ...previous,
            firstName,
          }))
        }
      />

      {errors.firstName ? (
        <Text style={styles.error}>{errors.firstName}</Text>
      ) : null}

      <DateField
        label={t("dateOfBirth")}
        placeholder={t("chooseTheDateOfBirth")}
        value={values.dateOfBirth}
        onChange={(dateOfBirth) =>
          setValues((previous) => ({ ...previous, dateOfBirth }))
        }
        maximumDate={toIsoDate(new Date())}
        error={errors.dateOfBirth}
      />
      <Text style={styles.hint}>{t("weUseItToKeepTheAge")}</Text>

      <FamilyAvatarField
        values={values}
        savedPhoto={savedPhoto}
        allowPhoto={allowPhoto}
        onChange={(changes) => setValues((previous) => ({ ...previous, ...changes }))}
      />

      <Text style={styles.label}>{t("interestsOptional")}</Text>

      <View style={styles.options}>
        {ACTIVITY_CATEGORIES.map((interest) => {
          const selected = values.interests.includes(interest);

          return (
            <Pressable
              key={interest}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={() => toggleInterest(interest)}
              style={[styles.option, selected && styles.selected]}
            >
              <Ionicons
                name="star-outline"
                size={15}
                color={selected ? colors.primaryDark : colors.textMuted}
              />
              <Text style={selected ? styles.selectedText : styles.optionText}>
                {categoryLabel(interest)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {errors.interests ? (
        <Text style={styles.error}>{errors.interests}</Text>
      ) : null}

      {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

      <Pressable
        accessibilityLabel={t("saveProfile")}
        accessibilityRole="button"
        disabled={isSaving}
        onPress={() => void handleSave()}
        style={styles.button}
      >
        {isSaving ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.buttonText}>{t("saveProfile")}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: 20,
      gap: 12,
      backgroundColor: colors.background,
    },
    title: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    eyebrow: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
    },
    subtitle: { color: colors.textMuted, lineHeight: 21, marginBottom: 8 },
    hint: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
    label: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 12,
      color: colors.text,
    },
    options: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    option: {
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.surface,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    selected: {
      borderColor: colors.primary,
      backgroundColor: colors.primarySoft,
    },
    optionText: { color: colors.textMuted },
    selectedText: { color: colors.primaryDark, fontWeight: "700" },
    error: {
      color: colors.danger,
    },
    button: {
      marginTop: 16,
      backgroundColor: colors.primary,
      borderRadius: 14,
      padding: 15,
      alignItems: "center",
    },
    buttonText: {
      color: colors.white,
      fontWeight: "700",
    },
  });
