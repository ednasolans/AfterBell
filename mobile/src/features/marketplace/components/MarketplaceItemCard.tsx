import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { photoUrl } from "../api/photoStorage";
import { formatItemKind, formatItemPrice } from "../format";
import { type MarketplaceItem } from "../types";

type MarketplaceItemCardProps = {
  item: MarketplaceItem;
  onPress: () => void;
};

// Cover photo, title, price and kind of an item, in the two-column grid.
// Pressing it opens the item
export function MarketplaceItemCard({
  item,
  onPress,
}: Readonly<MarketplaceItemCardProps>) {
  const styles = useThemedStyles(createStyles);
  // Subscribes to the language: the price and the kind are translated texts
  useTranslation();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.card}>
      <Image
        source={{ uri: photoUrl(item.photos[0]) }}
        style={styles.photo}
        contentFit="cover"
      />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.price}>{formatItemPrice(item.price)}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {formatItemKind(item)}
        </Text>
      </View>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    // A bit under half the width: the grid spreads the two cards of a row apart,
    // and a card alone in the last row does not stretch
    card: {
      width: "48%",
      marginBottom: 12,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    photo: {
      width: "100%",
      aspectRatio: 1,
      backgroundColor: colors.surfaceMuted,
    },
    text: { padding: 10, gap: 2 },
    title: { color: colors.text, fontSize: 15, fontWeight: "700" },
    price: { color: colors.primaryDark, fontWeight: "700" },
    meta: { color: colors.textMuted, fontSize: 12 },
  });
