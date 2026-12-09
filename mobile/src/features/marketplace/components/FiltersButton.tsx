import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type FiltersButtonProps = {
  // Applied filters
  count: number;
  expanded: boolean;
  onPress: () => void;
};

// Opens and closes the filter panel, and says how many filters are applied
export function FiltersButton({
  count,
  expanded,
  onPress,
}: Readonly<FiltersButtonProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count > 0 ? t("filtersCountActive", { count }) : t("filters")
      }
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={styles.button}
    >
      <Ionicons name="options-outline" size={18} color={colors.primaryDark} />
      <Text style={styles.text}>{t("filters")}</Text>
      {count > 0 ? <Text style={styles.badge}>{count}</Text> : null}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    // The same vertical margins as the search bar, so both line up
    button: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.primarySoft,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginTop: 12,
      marginBottom: 8,
    },
    text: { color: colors.primaryDark, fontWeight: "700" },
    badge: {
      minWidth: 20,
      textAlign: "center",
      color: colors.white,
      backgroundColor: colors.primary,
      borderRadius: 10,
      overflow: "hidden",
      fontSize: 12,
      fontWeight: "800",
      paddingHorizontal: 5,
    },
  });
