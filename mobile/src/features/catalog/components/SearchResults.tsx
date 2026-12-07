import { type EventFilters } from "../eventFilters";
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
import { colors } from "@/theme/colors";
import { SearchSummary } from "@/features/search-summary/components/SearchSummary";

import { matchesCatalogMode, type CatalogMode } from "../catalogMode";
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
  return total === 1 ? "1 activity found" : `${total} activities found`;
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
  const results = useSearchActivities(query, filters);
  const count = useSearchCount(query, filters);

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
          message="The search could not be completed."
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
  const resultKind = mode === "events" ? "events" : "activities";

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
            <Text style={styles.emptyTitle}>
              {query === ""
                ? `No ${resultKind} match these filters.`
                : `No ${resultKind} match "${query}".`}
            </Text>
            <Text style={styles.emptyHint}>
              {query === ""
                ? `Remove some filters to see more ${resultKind}.`
                : "Try other words, check the spelling or clear the search to see more results."}
            </Text>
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
  if (loading) {
    return (
      <ActivityIndicator
        style={styles.footer}
        accessibilityLabel="Loading more results"
      />
    );
  }
  if (failed) {
    return (
      <View style={styles.footer}>
        <Text style={styles.emptyHint}>More results could not be loaded.</Text>
        <Pressable accessibilityRole="button" onPress={onRetry}>
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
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
