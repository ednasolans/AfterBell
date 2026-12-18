import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatDate } from "@/lib/dates";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

// "Paid on 10/12/2026", with an icon so it does not rely on colour alone
export function PaidBadge({ paidAt }: Readonly<{ paidAt: string }>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.badge}>
      <Ionicons name="card-outline" size={16} color={colors.primaryDark} />
      <Text style={styles.text}>
        {t("paidOnDate", { date: formatDate(paidAt.slice(0, 10)) })}
      </Text>
    </View>
  );
}

// Themed, so it follows dark mode and the accent of each area (#263)
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    badge: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 4,
      backgroundColor: colors.primarySoft,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginTop: 4,
    },
    text: { color: colors.primaryDark, fontWeight: "800", fontSize: 13 },
  });
