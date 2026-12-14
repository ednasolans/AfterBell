import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { formatTimeSlot } from "@/lib/schedule";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { RatingSummary } from "@/components/RatingSummary";
import { formatAgeRanges, formatActivityPrice } from "@/lib/activityFormat";
import { type ActivityRating } from "@/lib/ratings";

import { type Activity } from "@/lib/activity";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";
import { ACTIVITY_STATUS_LABEL_KEYS } from "@/lib/activityStatus";
import { activityImage } from "@/lib/activityVisuals";
import { Image } from "expo-image";

import { ACTIVITY_TYPE_LABEL_KEYS } from "@/lib/activityTypes";
import { formatDateRange } from "@/lib/dates";

type ActivityCardProps = {
  activity: Activity;
  // Text of the address where it takes place, if it is already known
  address?: string;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting: boolean;
  // Extra content under the details, e.g. the places taken (another feature)
  footer?: ReactNode;
  // undefined: not known yet (nothing is shown); null: no reviews
  rating?: ActivityRating | null;
};

export function ActivityCard({
  activity,
  address,
  onEdit,
  onDelete,
  isDeleting,
  footer,
  rating,
}: ActivityCardProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { label: categoryLabel } = useCategoryLabels();
  const dates =
    activity.type === "whole_year"
      ? null
      : formatDateRange(activity.startDate, activity.endDate);

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        <Image
          source={activityImage(activity.category)}
          style={styles.image}
          contentFit="cover"
        />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {categoryLabel(activity.category)}
          </Text>
        </View>
        <View
          style={[
            styles.status,
            activity.status === "published" && styles.statusPublished,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              activity.status === "published" && styles.statusTextPublished,
            ]}
          >
            {t(ACTIVITY_STATUS_LABEL_KEYS[activity.status])}
          </Text>
        </View>
      </View>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{activity.title}</Text>
          <Ionicons
            name="ellipsis-horizontal"
            size={20}
            color={colors.textMuted}
          />
        </View>
        <RatingSummary rating={rating} />
        <View style={styles.metaRow}>
          <Ionicons
            name="calendar-outline"
            size={16}
            color={colors.primaryDark}
          />
          <Text style={styles.detail}>
            {t(ACTIVITY_TYPE_LABEL_KEYS[activity.type])}
          </Text>
        </View>
        {dates ? <Text style={styles.detail}>{dates}</Text> : null}
        {address ? (
          <View style={styles.metaRow}>
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.primaryDark}
            />
            <Text style={styles.detail}>{address}</Text>
          </View>
        ) : null}
        <Text style={styles.detail}>
          {t("activityAgeRanges", {
            ages: formatAgeRanges(activity.targetAgeRanges),
          })}
        </Text>
        {activity.schedule.length > 0 ? (
          <Text style={styles.detail}>
            {" "}
            {activity.schedule.map((slot) => formatTimeSlot(slot)).join(", ")}
          </Text>
        ) : null}
        <Text style={styles.detail}>
          {formatActivityPrice(activity.price, activity.pricePeriod)}
        </Text>
        {footer}
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={t("editTitle", { title: activity.title })}
          style={[styles.button, styles.editButton]}
        >
          <Ionicons
            name="create-outline"
            size={16}
            color={colors.primaryDark}
          />
          <Text style={styles.editText}>{t("edit")}</Text>
        </Pressable>
        <Pressable
          onPress={onDelete}
          disabled={isDeleting}
          accessibilityRole="button"
          accessibilityLabel={t("deleteTitle", { title: activity.title })}
          accessibilityState={{ disabled: isDeleting, busy: isDeleting }}
          style={[
            styles.button,
            styles.deleteButton,
            isDeleting && styles.buttonDisabled,
          ]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <Text style={styles.deleteText}>{t("delete")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: 20,
      marginBottom: 14,
    },
    imageWrap: { height: 116, position: "relative" },
    image: { width: "100%", height: "100%" },
    badge: {
      position: "absolute",
      left: 12,
      top: 12,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 9,
      backgroundColor: colors.white,
    },
    badgeText: { color: colors.primaryDark, fontSize: 11, fontWeight: "800" },
    // Draft or Published, in the opposite corner to the category
    status: {
      position: "absolute",
      right: 12,
      top: 12,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 9,
      backgroundColor: colors.surfaceMuted,
    },
    statusPublished: { backgroundColor: colors.primarySoft },
    statusText: { color: colors.textMuted, fontSize: 11, fontWeight: "800" },
    statusTextPublished: { color: colors.primaryDark },
    content: { padding: 15, gap: 6 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { flex: 1, fontSize: 18, fontWeight: "800", color: colors.text },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    detail: { color: colors.textMuted },
    actions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
      paddingHorizontal: 15,
      paddingBottom: 15,
    },
    button: {
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    editButton: { backgroundColor: colors.primarySoft },
    deleteButton: { backgroundColor: "#fff0f0" },
    buttonDisabled: { opacity: 0.4 },
    editText: { color: colors.primaryDark, fontWeight: "700" },
    deleteText: { color: colors.danger, fontWeight: "700" },
  });
