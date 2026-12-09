import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type TranslationKey } from "@/lib/i18n/i18n";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import {
  THEME_PREFERENCES,
  type ThemePreference,
} from "@/theme/themePreference";
import { useThemedStyles } from "@/theme/useThemedStyles";

const THEME_LABEL_KEYS: Record<ThemePreference, TranslationKey> = {
  system: "themeSystem",
  light: "themeLight",
  dark: "themeDark",
};

// Light, dark or the same as the phone. Saved on this phone only.
export function ThemeSelector() {
  const { t } = useTranslation();
  const { preference, setPreference } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t("appearance")}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("appearance")}
        style={styles.options}
      >
        {THEME_PREFERENCES.map((option) => {
          const checked = preference === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => void setPreference(option)}
              style={[styles.option, checked && styles.selected]}
            >
              <Text style={styles.label}>{t(THEME_LABEL_KEYS[option])}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    card: {
      gap: 8,
      padding: 16,
      backgroundColor: c.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    title: { color: c.text, fontSize: 16, fontWeight: "600" },
    options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    option: {
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: 10,
      borderWidth: 1,
      borderRadius: 10,
      borderColor: c.border,
    },
    selected: { borderWidth: 2, borderColor: c.primaryDark },
    label: { color: c.text },
  });
