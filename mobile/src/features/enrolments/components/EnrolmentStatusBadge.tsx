import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";

import { ENROLMENT_STATUS_LABEL_KEYS, type EnrolmentStatus } from "../types";

type IconName = ComponentProps<typeof Ionicons>["name"];

// Each status has its own icon and text, so it does not rely on colour alone
const STATUS_ICONS: Record<EnrolmentStatus, IconName> = {
  pending: "time-outline",
  accepted: "checkmark-circle-outline",
  rejected: "close-circle-outline",
  cancelled: "remove-circle-outline",
};

const STATUS_COLORS: Record<EnrolmentStatus, keyof ThemeColors> = {
  pending: "text",
  accepted: "primaryDark",
  rejected: "danger",
  cancelled: "textMuted",
};

export function EnrolmentStatusBadge({
  status,
}: Readonly<{ status: EnrolmentStatus }>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const color = colors[STATUS_COLORS[status]];
  return (
    <View style={styles.badge}>
      <Ionicons name={STATUS_ICONS[status]} size={16} color={color} />
      <Text style={[styles.text, { color }]}>
        {t(ENROLMENT_STATUS_LABEL_KEYS[status])}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 4 },
  text: { fontWeight: "700", fontSize: 13 },
});
