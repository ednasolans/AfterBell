import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";

import { ENROLMENT_STATE_LABEL_KEYS, type EnrolmentState } from "../types";

type IconName = ComponentProps<typeof Ionicons>["name"];

type StateLook = {
  icon: IconName;
  // Text and icon
  color: keyof ThemeColors;
  // Background of the badge
  background: keyof ThemeColors;
};

// Amber, green and grey. Each state also has its own icon and text, so it does
// not rely on colour alone.
export const ENROLMENT_STATE_LOOKS: Record<EnrolmentState, StateLook> = {
  pending_payment: {
    icon: "hourglass-outline",
    color: "warning",
    background: "warningSoft",
  },
  active: {
    icon: "checkmark-circle-outline",
    color: "success",
    background: "successSoft",
  },
  expired: {
    icon: "archive-outline",
    color: "textMuted",
    background: "surfaceMuted",
  },
};

export function EnrolmentStateBadge({
  state,
}: Readonly<{ state: EnrolmentState }>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const look = ENROLMENT_STATE_LOOKS[state];
  const color = colors[look.color];
  return (
    <View style={[styles.badge, { backgroundColor: colors[look.background] }]}>
      <Ionicons name={look.icon} size={16} color={color} />
      <Text style={[styles.text, { color }]}>
        {t(ENROLMENT_STATE_LABEL_KEYS[state])}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: { fontWeight: "800", fontSize: 13 },
});
