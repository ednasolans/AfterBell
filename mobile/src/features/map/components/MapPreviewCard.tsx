import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { categoryLabel } from "@/lib/activityCategories";
import { formatActivityPrice } from "@/lib/activityFormat";
import { ACTIVITY_TYPE_LABEL_KEYS } from "@/lib/activityTypes";
import { tr } from "@/lib/i18n/i18n";
import { activityImage } from "@/lib/activityVisuals";
import { formatDateRange } from "@/lib/dates";
import { colors } from "@/theme/colors";

import { type MapActivity } from "../types";

type MapPreviewCardProps = {
  activity: MapActivity;
  onPress: () => void;
};

// A small card of an activity of the map: name, type, dates and price.
// Tapping it opens the detail.
export function MapPreviewCard({
  activity,
  onPress,
}: Readonly<MapPreviewCardProps>) {
  const dates = formatDateRange(activity.startDate, activity.endDate);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open ${activity.title}`}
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
          {tr(ACTIVITY_TYPE_LABEL_KEYS[activity.type])} ·{" "}
          {categoryLabel(activity.category)}
        </Text>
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

const styles = StyleSheet.create({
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
