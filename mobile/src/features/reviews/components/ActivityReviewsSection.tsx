import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { RatingSummary } from "@/components/RatingSummary";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { cardStyle } from "@/theme/card";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useLatestActivityReviews } from "../hooks/useLatestActivityReviews";
import { LATEST_REVIEWS_COUNT } from "../types";
import { ReviewItem } from "./ReviewItem";

type ActivityReviewsSectionProps = {
  activityId: string;
  // Opens the screen with all the reviews
  onSeeAll: () => void;
};

function LinkButton({
  label,
  onPress,
}: Readonly<{ label: string; onPress: () => void }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

// The newest reviews of an activity, in its detail
export function ActivityReviewsSection({
  activityId,
  onSeeAll,
}: Readonly<ActivityReviewsSectionProps>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const ratings = useActivityRatings([activityId]);
  const rating = ratingOf(ratings, activityId);
  const latest = useLatestActivityReviews(activityId);

  function renderContent() {
    if (latest.isPending) {
      return <ActivityIndicator color={colors.primary} />;
    }
    if (latest.isError) {
      return (
        <View>
          <Text style={styles.text}>{t("reviewsCouldNotBeLoaded")}</Text>
          <LinkButton label={t("tryAgain")} onPress={() => latest.refetch()} />
        </View>
      );
    }
    if (latest.data.length === 0) {
      return <Text style={styles.text}>{t("thereAreNoReviewsYet")}</Text>;
    }
    return (
      <>
        {latest.data.map((review) => (
          <ReviewItem key={review.id} review={review} />
        ))}
        {rating && rating.reviewCount > LATEST_REVIEWS_COUNT ? (
          <LinkButton label={t("seeAllReviews")} onPress={onSeeAll} />
        ) : null}
      </>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {t("reviews")}
      </Text>
      {rating ? <RatingSummary variant="full" rating={rating} /> : null}
      {renderContent()}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { ...cardStyle(colors), marginTop: 16, gap: 10 },
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    text: { color: colors.textMuted, lineHeight: 21 },
    link: { color: colors.primaryDark, fontWeight: "700", marginTop: 4 },
  });
