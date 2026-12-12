import { tr } from "@/lib/i18n/i18n";
import { useTranslation } from "react-i18next";
import { type ReactElement } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { type SearchFilters } from "@/lib/searchFilters";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { colors } from "@/theme/colors";
import { SearchSummary } from "@/features/search-summary/components/SearchSummary";

import { useSearchActivities } from "../hooks/useSearchActivities";
import { useSearchCount } from "../hooks/useSearchCount";
import { CatalogActivityCard } from "./CatalogActivityCard";
import { ListStateView } from "./ListStateView";

type SearchResultsProps = {
  // Trimmed and valid; '' searches only with the filters
  query: string;
  // Valid
  filters: SearchFilters;
  onOpen: (id: string) => void;
  // Shown above the results, and scrolled with them
  header?: ReactElement;
};

function countLabel(total: number): string {
  return total === 1
    ? tr("1ActivityFound")
    : tr("countActivitiesFound", { count: total });
}

// The activities that match a search, with how many there are. More pages are
// loaded when the end of the list is reached.
export function SearchResults({
  query,
  filters,
  onOpen,
  header,
}: Readonly<SearchResultsProps>) {
  const { t } = useTranslation();
  const results = useSearchActivities(query, filters);
  const count = useSearchCount(query, filters);
  const ratings = useActivityRatings(
    results.data?.pages.flat().map((item) => item.activity.id) ?? [],
  );

  if (results.isPending) {
    return (
      <ListStateView header={header}>
        <LoadingView />
      </ListStateView>
    );
  }

  if (results.isError) {
    console.error("Search error:", results.error);
    return (
      <ListStateView header={header}>
        <ErrorView
          message={t("theSearchCouldNotBeCompleted")}
          onRetry={() => {
            void results.refetch();
            void count.refetch();
          }}
        />
      </ListStateView>
    );
  }

  const activities = results.data.pages.flat();

  return (
    <FlatList
      testID="search-results"
      style={styles.list}
      contentContainerStyle={styles.container}
      data={activities}
      keyExtractor={(item) => item.activity.id}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (
          results.hasNextPage &&
          !results.isFetchingNextPage &&
          !results.isFetchNextPageError
        ) {
          void results.fetchNextPage();
        }
      }}
      ListHeaderComponent={
        <>
          {header}
          {activities.length > 0 ? (
            <>
              {/* The AI summary only starts once there are results to summarize */}
              <SearchSummary
                filters={{ ...filters, query: query === "" ? null : query }}
                enabled
              />
              {count.data === undefined ? null : (
                <Text style={styles.count} accessibilityLiveRegion="polite">
                  {countLabel(count.data)}
                </Text>
              )}
            </>
          ) : null}
        </>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {query === ""
              ? t("noActivitiesMatchTheseFilters")
              : t("noActivitiesMatchSearch", { query })}
          </Text>
          <Text style={styles.emptyHint}>
            {query === ""
              ? t("removeSomeFiltersToSeeMoreActivities")
              : t("tryOtherWordsCheckTheSpellingOr")}
          </Text>
        </View>
      }
      ListFooterComponent={
        <SearchFooter
          loading={results.isFetchingNextPage}
          failed={results.isFetchNextPageError}
          onRetry={() => void results.fetchNextPage()}
        />
      }
      renderItem={({ item }) => (
        <CatalogActivityCard
          activity={item.activity}
          providerName={item.provider.contact?.name ?? null}
          isFavourite={item.isFavourite}
          schedule={item.activity.schedule}
          rating={ratingOf(ratings, item.activity.id)}
          onPress={() => onOpen(item.activity.id)}
        />
      )}
    />
  );
}

type SearchFooterProps = {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
};

// Below the results: a spinner while the next page loads, or a retry if it failed
function SearchFooter({
  loading,
  failed,
  onRetry,
}: Readonly<SearchFooterProps>) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <ActivityIndicator
        style={styles.footer}
        accessibilityLabel={t("loadingMoreResults")}
      />
    );
  }
  if (failed) {
    return (
      <View style={styles.footer}>
        <Text style={styles.emptyHint}>{t("moreResultsCouldNotBeLoaded")}</Text>
        <Pressable accessibilityRole="button" onPress={onRetry}>
          <Text style={styles.retry}>{t("tryAgain")}</Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.background },
  container: { padding: 16, paddingTop: 0 },
  count: {
    color: colors.textMuted,
    fontWeight: "700",
    marginBottom: 8,
  },
  empty: { alignItems: "center", marginTop: 24, gap: 6 },
  emptyTitle: { color: colors.text, fontWeight: "700", textAlign: "center" },
  emptyHint: { color: colors.textMuted, textAlign: "center" },
  footer: { alignItems: "center", paddingVertical: 16, gap: 6 },
  retry: { color: colors.primaryDark, fontWeight: "700" },
});
