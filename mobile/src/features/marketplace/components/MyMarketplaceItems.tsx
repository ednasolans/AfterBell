import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { photoUrl } from "../api/photoStorage";
import { formatItemPrice } from "../format";
import { useMyMarketplaceItems } from "../hooks/useMyMarketplaceItems";
import {
  MARKETPLACE_ITEM_STATUS_LABELS,
  MARKETPLACE_ITEM_TYPE_LABELS,
  type MarketplaceItem,
} from "../types";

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
      style={styles.row}
    >
      <Image
        source={{ uri: photoUrl(item.photos[0]) }}
        style={styles.photo}
        contentFit="cover"
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.rowPrice}>{formatItemPrice(item.price)}</Text>
        <Text style={styles.rowMeta}>
          {MARKETPLACE_ITEM_TYPE_LABELS[item.type]}
        </Text>
      </View>
      {item.status === "sold" ? (
        <Text style={styles.sold}>{MARKETPLACE_ITEM_STATUS_LABELS.sold}</Text>
      ) : null}
    </Pressable>
  );
}

// Provisional content of the Marketplace tab until the search exists (#184)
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    marginBottom: 10,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: {
    width: 64,
    height: 64,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  rowPrice: { color: colors.primaryDark, fontWeight: "700" },
  rowMeta: { color: colors.textMuted, fontSize: 12 },
  sold: { color: colors.textMuted, fontWeight: "700" },
  empty: { alignItems: "center", paddingVertical: 42, paddingHorizontal: 24 },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
  },
  emptyText: { color: colors.textMuted, textAlign: "center" },
});
