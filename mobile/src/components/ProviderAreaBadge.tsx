import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

// "Provider area" on the right of every provider header (#263), in the
// violet of the provider area, so providers always know where they are
export function ProviderAreaBadge() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.badge} accessibilityRole="text">
      <Ionicons name="briefcase-outline" size={14} color={colors.primaryDark} />
      <Text style={styles.text}>{t("providerArea")}</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.primarySoft,
      // The header leaves no margin on the right: 16 is the one of the content
      marginRight: 16,
    },
    text: { color: colors.primaryDark, fontWeight: "800", fontSize: 12 },
  });
