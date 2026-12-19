import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type OutdatedWarningProps = {
  onRegenerate: () => void;
};

// Same amber tones as the draft badge (ProfileStatusBadge)
// Shown when the technical sheet changed after the AI wrote the profile
export function OutdatedWarning({ onRegenerate }: Readonly<OutdatedWarningProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.card} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={22} color={colors.warning} />
      <View style={styles.body}>
        <Text style={styles.text}>
          {t("yourTechnicalSheetChangedAfterThisProfile")}
        </Text>
        <Pressable
          onPress={onRegenerate}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={styles.link}>{t("regenerateNow")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      gap: 12,
      padding: 16,
      borderRadius: 16,
      backgroundColor: colors.warningSoft,
      marginBottom: 12,
    },
    body: { flex: 1, gap: 8 },
    text: { color: colors.warning, lineHeight: 20 },
    link: { color: colors.warning, fontWeight: "800" },
  });
