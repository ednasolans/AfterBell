import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { photoUrl } from "../api/photoStorage";
import { formatItemKind, formatItemPrice } from "../format";
import { itemStatusLabel } from "../labels";
import { type MarketplaceItem } from "../types";

type MarketplaceItemSummaryProps = {
  item: MarketplaceItem;
};

// Cover photo, title, price and kind of an item, to show it in a list
export function MarketplaceItemSummary({
  item,
}: Readonly<MarketplaceItemSummaryProps>) {
  const styles = useThemedStyles(createStyles);
  // Subscribes to the language: the price and the kind are translated texts
  useTranslation();
  return (
    <View style={styles.row}>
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
        <Text style={styles.rowMeta}>{formatItemKind(item)}</Text>
      </View>
      {item.status === "sold" ? (
        <Text style={styles.sold}>{itemStatusLabel("sold")}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 10,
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
  });
