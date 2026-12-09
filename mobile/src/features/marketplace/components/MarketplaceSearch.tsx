import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { SearchBar } from "@/components/SearchBar";
import {
  SEARCH_DEBOUNCE_MS,
  trimSearchQuery,
  validateSearchQuery,
} from "@/lib/searchText";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  countMarketplaceFilters,
  describeMarketplaceFilters,
} from "../filters";
import { useSearchMarketplaceItems } from "../hooks/useSearchMarketplaceItems";
import { NO_MARKETPLACE_FILTERS, type MarketplaceFilters } from "../types";
import { FiltersButton } from "./FiltersButton";
import { MarketplaceFilterPanel } from "./MarketplaceFilterPanel";
import { MarketplaceItemCard } from "./MarketplaceItemCard";

type MarketplaceSearchProps = {
  onCreate: () => void;
  onOpenMine: () => void;
  onOpenItem: (id: string) => void;
};

type SearchResults = ReturnType<typeof useSearchMarketplaceItems>;

// What the list shows while it has no items: loading, an error, or no matches
function EmptyState({ results }: Readonly<{ results: SearchResults }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  if (results.isPending) {
    return <LoadingView />;
  }
  if (results.isError) {
    return (
      <ErrorView
        message={t("itemsCouldNotBeLoaded")}
        onRetry={() => results.refetch()}
      />
    );
  }
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{t("noItemsMatchYourSearch")}</Text>
      <Text style={styles.emptyText}>
        {t("tryOtherWordsOrRemoveSomeFilters")}
      </Text>
    </View>
  );
}

// The search bar and the filters above the second-hand items. The filters
// combine with the text and with each other.
export function MarketplaceSearch({
  onCreate,
  onOpenMine,
  onOpenItem,
}: Readonly<MarketplaceSearchProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const [text, setText] = useState("");
  // The text sent with the keyboard's search key, searched without the pause
  const [submitted, setSubmitted] = useState<string | null>(null);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const [filters, setFilters] = useState<MarketplaceFilters>(
    NO_MARKETPLACE_FILTERS,
  );
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const { label: categoryLabel } = useCategoryLabels();

  const query =
    trimSearchQuery(text) === "" || text === submitted
      ? trimSearchQuery(text)
      : trimSearchQuery(debounced);
  const invalid = validateSearchQuery(query);
  // An invalid text is not searched, but the filters still are
  const searched = invalid ? "" : query;
  const results = useSearchMarketplaceItems(searched, filters);
  const summary = describeMarketplaceFilters(filters, categoryLabel);

  // Scrolled with the items. The search bar stays outside: the list changes
  // when a search starts, and an input inside it would lose the keyboard.
  const header = (
    <View>
      {/* Mounted only while open, so its draft starts from the applied filters */}
      {isPanelOpen ? (
        <MarketplaceFilterPanel
          filters={filters}
          onApply={(applied) => {
            setFilters(applied);
            setIsPanelOpen(false);
          }}
        />
      ) : null}
      <View style={styles.buttons}>
        <Pressable
          onPress={onCreate}
          accessibilityRole="button"
          accessibilityLabel={t("sellAnItem")}
          style={[styles.button, styles.primaryButton]}
        >
          <Ionicons name="add-circle-outline" size={20} color={colors.white} />
          <Text style={styles.primaryButtonText}>{t("sellAnItem")}</Text>
        </Pressable>
        <Pressable
          onPress={onOpenMine}
          accessibilityRole="button"
          accessibilityLabel={t("myItems")}
          style={[styles.button, styles.secondaryButton]}
        >
          <Text style={styles.secondaryButtonText}>{t("myItems")}</Text>
        </Pressable>
      </View>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {t("itemsForSale")}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        {/* flex: 1 so the bar takes the width the button leaves */}
        <View style={styles.searchBar}>
          <SearchBar
            value={text}
            onChangeText={setText}
            onSubmit={() => setSubmitted(text)}
            onClear={() => setText("")}
            placeholder={t("searchSecondHandItems")}
            accessibilityLabel={t("searchItems")}
          />
        </View>
        <FiltersButton
          count={countMarketplaceFilters(filters)}
          expanded={isPanelOpen}
          onPress={() => setIsPanelOpen((open) => !open)}
        />
      </View>
      {invalid ? <Text style={styles.invalid}>{invalid}</Text> : null}
      {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      {/* One list for every state, so the header (and the open filter panel
          with its draft) is not rebuilt each time a search starts or ends */}
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={results.data ?? []}
        numColumns={2}
        columnWrapperStyle={styles.columns}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState results={results} />}
        renderItem={({ item }) => (
          <MarketplaceItemCard
            item={item}
            onPress={() => onOpenItem(item.id)}
          />
        )}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    searchRow: {
      flexDirection: "row",
      // stretch: the Filters button takes the height of the search bar, which
      // depends on the font size. Both have the same vertical margins.
      alignItems: "stretch",
      paddingRight: 16,
    },
    searchBar: { flex: 1 },
    list: { backgroundColor: colors.background },
    columns: { justifyContent: "space-between" },
    // flexGrow: the loading and error views fill the space under the header
    listContent: { padding: 16, paddingTop: 0, flexGrow: 1 },
    buttons: { flexDirection: "row", gap: 8, marginBottom: 12 },
    button: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    primaryButton: { backgroundColor: colors.primary },
    primaryButtonText: { color: colors.white, fontSize: 16, fontWeight: "700" },
    secondaryButton: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryButtonText: {
      color: colors.primaryDark,
      fontSize: 16,
      fontWeight: "700",
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800",
      marginTop: 4,
      marginBottom: 10,
    },
    invalid: {
      color: colors.danger,
      marginHorizontal: 16,
      marginTop: 6,
      marginBottom: 6,
    },
    summary: { color: colors.textMuted, marginHorizontal: 16, marginBottom: 8 },
    empty: { alignItems: "center", paddingVertical: 42, paddingHorizontal: 24 },
    emptyTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800",
      marginBottom: 6,
    },
    emptyText: { color: colors.textMuted, textAlign: "center" },
  });
