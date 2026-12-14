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
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";
import { SearchSummary } from "@/features/search-summary/components/SearchSummary";

import { matchesCatalogMode, type CatalogMode } from "../catalogMode";
import { type EventFilters } from "../eventFilters";
import { useSearchActivities } from "../hooks/useSearchActivities";
import { useSearchCount } from "../hooks/useSearchCount";
import { CatalogActivityCard } from "./CatalogActivityCard";
import { ListStateView } from "./ListStateView";

type SearchResultsProps = {
  mode: CatalogMode;
  // Trimmed and valid; '' searches only with the filters
  query: string;
  // Valid
  filters: SearchFilters;
  eventFilters?: EventFilters;
  onOpen: (id: string) => void;
  // Shown above the results, and scrolled with them
  header?: ReactElement;
};

function countLabel(total: number): string {
  return total === 1
    ? tr("1ActivityFound")
    : tr("countActivitiesFound", { count: total });
}

// Texts shown when nothing matches. The event texts are not translated yet.
function emptyTitle(mode: CatalogMode, query: string): string {
  if (mode === "events") {
    return query === ""
      ? "No events match these filters."
      : `No events match "${query}".`;
  }
  return query === ""
    ? tr("noActivitiesMatchTheseFilters")
    : tr("noActivitiesMatchSearch", { query });
}

function emptyHint(mode: CatalogMode, query: string): string {
  if (mode === "events") {
    return query === ""
      ? "Remove some filters to see more events."
      : "Try other words, check the spelling or clear the search to see more results.";
  }
  return query === ""
    ? tr("removeSomeFiltersToSeeMoreActivities")
    : tr("tryOtherWordsCheckTheSpellingOr");
}

// The activities that match a search, with how many there are. More pages are
// loaded when the end of the list is reached.
export function SearchResults({
  mode,
  eventFilters,
  query,
  filters,
  onOpen,
  header,
}: Readonly<SearchResultsProps>) {
  const styles = useThemedStyles(createStyles);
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

  const allResults = results.data.pages.flat();
  const activities = allResults.filter(({ activity }) =>
    matchesCatalogMode(activity, mode, eventFilters),
  );
  const canLoadMore =
    results.hasNextPage &&
    !results.isFetchingNextPage &&
    !results.isFetchNextPageError;

  return (
    <FlatList
      testID="search-results"
      style={styles.list}
      contentContainerStyle={styles.container}
      data={activities}
      keyExtractor={(item) => item.activity.id}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (canLoadMore) {
          void results.fetchNextPage();
        }
      }}
      ListHeaderComponent={
        <>
          {header}
          {allResults.length > 0 ? (
            <>
              <Text style={styles.scope}>
                Search overview · Activities and events
              </Text>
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
        results.hasNextPage ? undefined : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{emptyTitle(mode, query)}</Text>
            <Text style={styles.emptyHint}>{emptyHint(mode, query)}</Text>
          </View>
        )
      }
      ListFooterComponent={
        <>
          {canLoadMore ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void results.fetchNextPage()}
              style={styles.footer}
            >
              <Text style={styles.retry}>Load more results</Text>
            </Pressable>
          ) : null}
          <SearchFooter
            loading={results.isFetchingNextPage}
            failed={results.isFetchNextPageError}
            onRetry={() => void results.fetchNextPage()}
          />
        </>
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
function SearchFooter({ loading, failed, onRetry }: SearchFooterProps) {
  const styles = useThemedStyles(createStyles);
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { backgroundColor: colors.background },
    container: { padding: 16, paddingTop: 0 },
    scope: { color: colors.textMuted, fontSize: 12, marginBottom: 4 },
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
