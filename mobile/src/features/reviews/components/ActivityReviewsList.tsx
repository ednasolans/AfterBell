import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, StyleSheet, Text } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { RatingSummary } from "@/components/RatingSummary";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { colors } from "@/theme/colors";

import { useActivityReviews } from "../hooks/useActivityReviews";
import { ReviewItem } from "./ReviewItem";

type ActivityReviewsListProps = {
  activityId: string;
};

// All the reviews of an activity, newest first, loaded page by page
export function ActivityReviewsList({
  activityId,
}: Readonly<ActivityReviewsListProps>) {
  const { t } = useTranslation();
  const reviews = useActivityReviews(activityId);
  const ratings = useActivityRatings([activityId]);

  if (reviews.isPending) {
    return <LoadingView />;
  }

  if (reviews.isError) {
    console.error("Reviews error:", reviews.error);
    return (
      <ErrorView
        message={t("reviewsCouldNotBeLoaded")}
        onRetry={() => reviews.refetch()}
      />
    );
  }

  return (
    <FlatList
      testID="activity-reviews-list"
      style={styles.list}
      contentContainerStyle={styles.container}
      data={reviews.data.pages.flat()}
      keyExtractor={(review) => review.id}
      refreshing={reviews.isRefetching && !reviews.isFetchingNextPage}
      onRefresh={() => reviews.refetch()}
      onEndReached={() => {
        if (reviews.hasNextPage && !reviews.isFetchingNextPage) {
          void reviews.fetchNextPage();
        }
      }}
      ListHeaderComponent={
        <RatingSummary variant="full" rating={ratingOf(ratings, activityId)} />
      }
      ListEmptyComponent={
        <Text style={styles.empty}>{t("thereAreNoReviewsYet")}</Text>
      }
      ListFooterComponent={
        reviews.isFetchingNextPage ? (
          <ActivityIndicator color={colors.primary} />
        ) : undefined
      }
      renderItem={({ item }) => <ReviewItem review={item} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.background },
  container: { padding: 16, gap: 12 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 24 },
});
