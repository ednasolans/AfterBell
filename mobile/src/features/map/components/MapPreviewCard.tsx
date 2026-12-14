import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { RatingSummary } from "@/components/RatingSummary";
import { formatActivityPrice } from "@/lib/activityFormat";
import { ACTIVITY_TYPE_LABEL_KEYS } from "@/lib/activityTypes";
import { activityImage } from "@/lib/activityVisuals";
import { formatDateRange } from "@/lib/dates";
import { type ActivityRating } from "@/lib/ratings";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { type MapActivity } from "../types";

type MapPreviewCardProps = {
  activity: MapActivity;
  // undefined: not known yet (nothing is shown); null: no reviews
  rating?: ActivityRating | null;
  onPress: () => void;
};

// A small card of an activity of the map: name, type, dates and price.
// Tapping it opens the detail.
export function MapPreviewCard({
  activity,
  rating,
  onPress,
}: Readonly<MapPreviewCardProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { label: categoryLabel } = useCategoryLabels();
  const dates = formatDateRange(activity.startDate, activity.endDate);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("openTitle", { title: activity.title })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Image
        source={activityImage(activity.category)}
        style={styles.image}
        contentFit="cover"
      />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {activity.title}
        </Text>
        <Text style={styles.type}>
          {t(ACTIVITY_TYPE_LABEL_KEYS[activity.type])} ·{" "}
          {categoryLabel(activity.category)}
        </Text>
        <RatingSummary rating={rating} />
        {dates ? (
          <View style={styles.dates}>
            <Ionicons
              name="calendar-outline"
              size={13}
              color={colors.textMuted}
            />
            <Text style={styles.datesText}>{dates}</Text>
          </View>
        ) : null}
        <Text style={styles.price}>
          {formatActivityPrice(activity.price, activity.pricePeriod)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
    },
    pressed: { opacity: 0.8 },
    image: { width: 72, height: 72, borderRadius: 12 },
    body: { flex: 1, gap: 3 },
    title: { color: colors.text, fontSize: 16, fontWeight: "800" },
    type: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
    dates: { flexDirection: "row", alignItems: "center", gap: 4 },
    datesText: { color: colors.textMuted, fontSize: 13 },
    price: { color: colors.text, fontSize: 14, fontWeight: "700" },
  });
