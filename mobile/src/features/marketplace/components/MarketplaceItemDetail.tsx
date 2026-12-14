import { type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  formatItemKind,
  formatItemPrice,
  formatItemPublishedDate,
} from "../format";
import { useMarketplaceItemDetail } from "../hooks/useMarketplaceItemDetail";
import { itemStatusLabel } from "../labels";
import { MARKETPLACE_PHOTOS_BUCKET, type MarketplaceItem } from "../types";
import { SellerItemActions } from "./SellerItemActions";

type MarketplaceItemDetailProps = {
  id: string;
  // Only for the seller's own items, while they are published
  onEdit: () => void;
  // After the seller deletes the item: the screen leaves
  onDeleted: () => void;
  // Only for buyers: how to contact the seller (#227 brings the chat one)
  renderFooter?: (item: MarketplaceItem) => ReactNode;
};

// Photos, price, kind, description and date of an item. The title is in the
// header of the screen.
export function MarketplaceItemDetail({
  id,
  onEdit,
  onDeleted,
  renderFooter,
}: Readonly<MarketplaceItemDetailProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const query = useMarketplaceItemDetail(id);

  if (query.isPending) {
    return <LoadingView />;
  }

  if (query.isError) {
    return (
      <ErrorView
        message={t("itemCouldNotBeLoaded")}
        onRetry={() => query.refetch()}
      />
    );
  }

  if (!query.data) {
    return (
      <Text style={styles.notFound}>{t("thisItemIsNoLongerAvailable")}</Text>
    );
  }

  const { item, isMine } = query.data;
  return (
    <ScrollView style={styles.screen}>
      <PhotoCarousel photos={item.photos} bucket={MARKETPLACE_PHOTOS_BUCKET} />
      <View style={styles.body}>
        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatItemPrice(item.price)}</Text>
          {item.status === "sold" ? (
            <Text style={styles.sold}>{itemStatusLabel("sold")}</Text>
          ) : null}
        </View>
        <Text style={styles.kind}>{formatItemKind(item)}</Text>
        {item.description ? (
          <Text style={styles.description}>{item.description}</Text>
        ) : null}
        <Text style={styles.date}>
          {formatItemPublishedDate(item.createdAt)}
        </Text>
        {isMine ? (
          <SellerItemActions
            item={item}
            onEdit={onEdit}
            onDeleted={onDeleted}
          />
        ) : (
          renderFooter?.(item)
        )}
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    body: { padding: 16, gap: 8 },
    priceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sold: { color: colors.textMuted, fontWeight: "700" },
    price: { fontSize: 26, fontWeight: "800", color: colors.primaryDark },
    kind: { color: colors.text, fontWeight: "700" },
    description: { color: colors.textMuted, lineHeight: 22 },
    date: { color: colors.textMuted, fontSize: 12, marginBottom: 8 },
    notFound: { textAlign: "center", color: colors.textMuted, marginTop: 24 },
  });
