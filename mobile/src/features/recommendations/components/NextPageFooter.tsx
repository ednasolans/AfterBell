import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type NextPageFooterProps = {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
};

// At the end of a list: a spinner while the next page loads, or a retry if it failed
export function NextPageFooter({
  loading,
  failed,
  onRetry,
}: Readonly<NextPageFooterProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  if (loading) {
    return (
      <ActivityIndicator
        style={styles.footer}
        accessibilityLabel={t("loadingMoreRecommendations")}
      />
    );
  }
  if (failed) {
    return (
      <View style={styles.footer}>
        <Text style={styles.message}>
          {t("moreRecommendationsCouldNotBeLoaded")}
        </Text>
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={8}>
          <Text style={styles.retry}>{t("tryAgain")}</Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    footer: {
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
      gap: 6,
    },
    message: { color: colors.textMuted, textAlign: "center", maxWidth: 200 },
    retry: { color: colors.primaryDark, fontWeight: "700" },
  });
