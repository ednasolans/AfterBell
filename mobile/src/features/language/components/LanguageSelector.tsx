import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { LANGUAGES, LANGUAGE_LABELS } from "@/lib/i18n/language";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { saveLanguage } from "../api/saveLanguage";

export function LanguageSelector() {
  const styles = useThemedStyles(createStyles);
  const { t, i18n } = useTranslation();
  const { mutate, isPending, isError } = useMutation({
    mutationFn: saveLanguage,
  });

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t("language")}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("language")}
        style={styles.options}
      >
        {LANGUAGES.map((language) => {
          const checked = i18n.resolvedLanguage === language;
          return (
            <Pressable
              key={language}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: isPending }}
              disabled={isPending}
              onPress={() => mutate(language)}
              style={[styles.option, checked && styles.selected]}
            >
              <Text style={styles.label}>{LANGUAGE_LABELS[language]}</Text>
            </Pressable>
          );
        })}
      </View>
      {isError && (
        <Text accessibilityRole="alert" style={styles.label}>
          {t("languageSaveError")}
        </Text>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: 8,
      padding: 16,
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    title: { color: colors.text, fontSize: 16, fontWeight: "600" },
    options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    option: {
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 10,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: colors.border,
    },
    selected: { borderWidth: 2, borderColor: colors.primaryDark },
    label: { color: colors.text },
  });
