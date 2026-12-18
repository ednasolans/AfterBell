import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { type MapActivity } from "../types";
import { MapPreviewCard } from "./MapPreviewCard";

type MapPreviewProps = {
  // One activity, or every activity of a place (the same address)
  activities: MapActivity[];
  onOpen: (id: string) => void;
  onClose: () => void;
};

// The panel at the bottom of the map with the tapped marker: the card of its
// activity, or a list when several share the address
export function MapPreview({
  activities,
  onOpen,
  onClose,
}: Readonly<MapPreviewProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const isPlace = activities.length > 1;
  const ratings = useActivityRatings(activities.map((activity) => activity.id));

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        {isPlace ? (
          <Text style={styles.title} accessibilityRole="header">
            {t("mapActivitiesAtThisAddress", { count: activities.length })}
          </Text>
        ) : (
          <View style={styles.title} />
        )}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("closePreview")}
          hitSlop={10}
        >
          <Ionicons name="close" size={22} color={colors.textMuted} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        // A long list scrolls inside the panel, the map stays visible
        scrollEnabled={isPlace}
      >
        {activities.map((activity) => (
          <MapPreviewCard
            key={activity.id}
            activity={activity}
            rating={ratingOf(ratings, activity.id)}
            onPress={() => onOpen(activity.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    panel: {
      position: "absolute",
      left: 12,
      right: 12,
      // Above the attribution, which must stay visible
      bottom: 28,
      maxHeight: "50%",
      padding: 12,
      gap: 8,
      backgroundColor: colors.background,
      borderRadius: 20,
      shadowColor: "#17342f",
      shadowOpacity: 0.15,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "800" },
    list: { flexGrow: 0 },
    listContent: { gap: 8 },
  });
