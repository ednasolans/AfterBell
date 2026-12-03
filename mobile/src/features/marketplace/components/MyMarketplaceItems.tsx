import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { useMyMarketplaceItems } from "../hooks/useMyMarketplaceItems";
import { type MarketplaceItem } from "../types";
import { MarketplaceItemSummary } from "./MarketplaceItemSummary";

type MyMarketplaceItemsProps = {
  onCreate: () => void;
  onEdit: (id: string) => void;
};

function ItemRow({
  item,
  onEdit,
}: {
  item: MarketplaceItem;
  onEdit: (id: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onEdit(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${item.title}`}
    >
      <MarketplaceItemSummary item={item} />
    </Pressable>
  );
}

// The family's own items, sold ones included
export function MyMarketplaceItems({
  onCreate,
  onEdit,
}: MyMarketplaceItemsProps) {
  const { t } = useTranslation();
  const items = useMyMarketplaceItems();

  if (items.isPending) {
    return <LoadingView />;
  }

  if (items.isError) {
    return (
      <ErrorView
        message="Your items could not be loaded."
        onRetry={() => items.refetch()}
      />
    );
  }

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={items.data}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View>
          <Text style={styles.eyebrow}>{t("marketplace").toUpperCase()}</Text>
          <Text style={styles.title} accessibilityRole="header">
            My items
          </Text>
          <Pressable
            onPress={onCreate}
            accessibilityRole="button"
            accessibilityLabel="Sell an item"
            style={styles.createButton}
          >
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={colors.white}
            />
            <Text style={styles.createButtonText}>Sell an item</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            You are not selling anything yet.
          </Text>
          <Text style={styles.emptyText}>
            Sell what your children no longer use.
          </Text>
        </View>
      }
      renderItem={({ item }) => <ItemRow item={item} onEdit={onEdit} />}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: colors.background, flexGrow: 1 },
  eyebrow: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
    marginTop: 4,
    marginBottom: 14,
  },
  createButton: {
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.primary,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  createButtonText: { color: colors.white, fontSize: 16, fontWeight: "700" },
  empty: { alignItems: "center", paddingVertical: 42, paddingHorizontal: 24 },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
  },
  emptyText: { color: colors.textMuted, textAlign: "center" },
});
