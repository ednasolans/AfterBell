import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { useMyMarketplaceItems } from "../hooks/useMyMarketplaceItems";
import { type MarketplaceItem } from "../types";
import { MarketplaceItemSummary } from "./MarketplaceItemSummary";
import { SellerItemActions } from "./SellerItemActions";

type MyMarketplaceItemsProps = {
  onCreate: () => void;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
};

function ItemRow({
  item,
  onOpen,
  onEdit,
}: {
  item: MarketplaceItem;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
}) {
  // The buttons are outside the pressable row: a button inside another one
  // is not reachable with a screen reader
  return (
    <View style={styles.row}>
      <Pressable onPress={() => onOpen(item.id)} accessibilityRole="button">
        <MarketplaceItemSummary item={item} />
      </Pressable>
      <SellerItemActions item={item} onEdit={() => onEdit(item.id)} />
    </View>
  );
}

// The family's own items, sold ones included, with what the seller can do
// with each one
export function MyMarketplaceItems({
  onCreate,
  onOpen,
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
        message={t("yourItemsCouldNotBeLoaded")}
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
            {t("myItems")}
          </Text>
          <Pressable
            onPress={onCreate}
            accessibilityRole="button"
            accessibilityLabel={t("sellAnItem")}
            style={styles.createButton}
          >
            <Ionicons
              name="add-circle-outline"
              size={20}
              color={colors.white}
            />
            <Text style={styles.createButtonText}>{t("sellAnItem")}</Text>
          </Pressable>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            {t("youAreNotSellingAnythingYet")}
          </Text>
          <Text style={styles.emptyText}>
            {t("sellWhatYourChildrenNoLongerUse")}
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <ItemRow item={item} onOpen={onOpen} onEdit={onEdit} />
      )}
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
  row: { gap: 8, marginBottom: 16 },
});
