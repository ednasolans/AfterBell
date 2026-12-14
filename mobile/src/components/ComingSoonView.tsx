import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type ComingSoonViewProps = {
  title: string;
};

// Placeholder for the tabs whose feature is not built yet
export function ComingSoonView({ title }: Readonly<ComingSoonViewProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.container}>
      <Ionicons name="construct-outline" size={40} color={colors.textMuted} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.text}>{t("comingSoon")}</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      padding: 16,
      backgroundColor: colors.background,
    },
    title: { color: colors.text, fontSize: 20, fontWeight: "800" },
    text: { color: colors.textMuted, fontSize: 15 },
  });
