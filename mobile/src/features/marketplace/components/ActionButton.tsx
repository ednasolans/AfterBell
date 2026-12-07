import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from "react-native";

import { colors } from "@/theme/colors";

type ActionButtonProps = {
  label: string;
  // Includes the title, so the buttons of each item have their own name
  accessibilityLabel: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  tone: "primary" | "danger";
  onPress: () => void;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
};

// Small button with an icon, to act on an item
export function ActionButton({
  label,
  accessibilityLabel,
  icon,
  tone,
  onPress,
  busy = false,
  style,
}: Readonly<ActionButtonProps>) {
  const isDanger = tone === "danger";
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: busy, busy }}
      style={[
        styles.button,
        isDanger ? styles.dangerButton : styles.primaryButton,
        busy && styles.buttonBusy,
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={16}
        color={isDanger ? colors.danger : colors.primaryDark}
      />
      <Text style={isDanger ? styles.dangerText : styles.primaryText}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  primaryButton: { backgroundColor: colors.primarySoft },
  dangerButton: { backgroundColor: "#fff0f0" },
  buttonBusy: { opacity: 0.4 },
  // A long label goes on two lines instead of moving the button down
  primaryText: {
    flexShrink: 1,
    textAlign: "center",
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  dangerText: {
    flexShrink: 1,
    textAlign: "center",
    fontSize: 13,
    color: colors.danger,
    fontWeight: "700",
  },
});
