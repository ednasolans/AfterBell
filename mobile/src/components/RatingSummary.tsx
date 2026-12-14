import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatRating, type ActivityRating } from "@/lib/ratings";
import { colors } from "@/theme/colors";

type RatingSummaryProps = {
  // undefined: not known yet (shows nothing); null: the activity has no reviews
  rating: ActivityRating | null | undefined;
  // compact: "★ 4,3 (12)" for the cards; full: "★ 4,3 · 12 reviews" for the detail
  variant?: "compact" | "full";
};

// The average rating of an activity, as the cards and the detail show it
export function RatingSummary({
  rating,
  variant = "compact",
}: Readonly<RatingSummaryProps>) {
  const { t } = useTranslation();

  if (rating === undefined) {
    return null;
  }
  if (rating === null) {
    return <Text style={styles.none}>{t("noReviews")}</Text>;
  }

  const average = formatRating(rating.averageRating);
  const reviews =
    rating.reviewCount === 1
      ? t("1Review")
      : t("countReviews", { count: rating.reviewCount });
  return (
    <View
      accessible
      accessibilityLabel={t("averageRatingLabel", { rating: average, reviews })}
      style={styles.row}
    >
      <Ionicons name="star" size={14} color={colors.accent} />
      <Text style={styles.text}>
        {variant === "compact"
          ? `${average} (${rating.reviewCount})`
          : `${average} · ${reviews}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  text: { color: colors.text, fontSize: 13, fontWeight: "700" },
  none: { color: colors.textMuted, fontSize: 13 },
});
