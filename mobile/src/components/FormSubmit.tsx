import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type FormSubmitProps = {
  label: string;
  onPress: () => void;
  isSaving: boolean;
  // The form has validation errors (shown under each field)
  hasFieldErrors: boolean;
  // Message shown when saving failed, or null
  saveError: string | null;
};

// Footer shared by every form: summary of errors and the save button
export function FormSubmit({
  label,
  onPress,
  isSaving,
  hasFieldErrors,
  saveError,
}: Readonly<FormSubmitProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <>
      {hasFieldErrors ? (
        <Text style={styles.formError}>
          {t("pleaseFixTheErrorsAboveBeforeSaving")}
        </Text>
      ) : null}

      {saveError ? <Text style={styles.formError}>{saveError}</Text> : null}

      <Pressable
        onPress={onPress}
        disabled={isSaving}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isSaving, busy: isSaving }}
        style={[styles.button, isSaving && styles.buttonDisabled]}
      >
        {isSaving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{label}</Text>
        )}
      </Pressable>
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    formError: {
      color: colors.danger,
      marginTop: 8,
      textAlign: "center",
    },
    button: {
      marginTop: 16,
      marginBottom: 32,
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: "center",
      backgroundColor: colors.primary,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      color: colors.white,
      fontSize: 16,
      fontWeight: "600",
    },
  });
