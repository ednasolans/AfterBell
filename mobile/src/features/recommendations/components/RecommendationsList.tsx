import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { loadNextPage, useRecommendations } from "../hooks/useRecommendations";
import { NextPageFooter } from "./NextPageFooter";
import { RecommendationCard } from "./RecommendationCard";
import {
  type RecommendationActionHandlers,
  RecommendationsStatus,
} from "./RecommendationsStatus";

type RecommendationsListProps = {
  // The profile the customer is exploring for: its activities go first
  profileId: string | null;
  // false while the active profile is not known yet, so nothing is asked twice
  profileReady?: boolean;
  onOpen: (id: string) => void;
  // What to do when there are no recommendations (set the town, add a profile…)
  actions: RecommendationActionHandlers;
};

// Every recommendation, one page after another ("See all")
export function RecommendationsList({
  profileId,
  profileReady = true,
  onOpen,
  actions,
}: Readonly<RecommendationsListProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const recommendations = useRecommendations(profileId, profileReady);
  const ratings = useActivityRatings(
    recommendations.data?.pages.flatMap((page) =>
      page.recommendations.map((item) => item.activity.id),
    ) ?? [],
  );

  if (recommendations.isPending) {
    return <LoadingView />;
  }

  // A later page that fails keeps the loaded ones: its footer offers a retry
  const pages = recommendations.data?.pages;
  if (!pages) {
    return (
      <ErrorView
        message={t("yourRecommendationsCouldNotBeLoaded")}
        onRetry={() => void recommendations.refetch()}
      />
    );
  }

  const status = pages[0].status;
  if (status !== "OK") {
    return (
      <View style={styles.status}>
        <RecommendationsStatus status={status} actions={actions} />
      </View>
    );
  }

  return (
    <FlatList
      testID="recommendations-list"
      style={styles.list}
      contentContainerStyle={styles.container}
      data={pages.flatMap((page) => page.recommendations)}
      keyExtractor={(item) => item.activity.id}
      refreshing={recommendations.isRefetching}
      onRefresh={() => void recommendations.refetch()}
      onEndReachedThreshold={0.5}
      onEndReached={() => loadNextPage(recommendations)}
      ListEmptyComponent={
        <Text style={styles.empty}>{t("thereAreNoRecommendationsYet")}</Text>
      }
      ListFooterComponent={
        <NextPageFooter
          loading={recommendations.isFetchingNextPage}
          failed={recommendations.isFetchNextPageError}
          onRetry={() => void recommendations.fetchNextPage()}
        />
      }
      renderItem={({ item }) => (
        <RecommendationCard
          recommendation={item}
          onOpen={onOpen}
          rating={ratingOf(ratings, item.activity.id)}
        />
      )}
    />
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { backgroundColor: colors.background },
    container: { padding: 16 },
    status: { padding: 16 },
    empty: { textAlign: "center", color: colors.textMuted, marginTop: 24 },
  });
