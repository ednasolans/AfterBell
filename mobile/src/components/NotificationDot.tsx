import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

export const NOTIFICATION_DOT_TEST_ID = "notification-dot";

// A small red dot that says there is something new. It is only drawn: the
// element that has it also says it in its accessibility label.
export function NotificationDot({
  style,
}: Readonly<{ style?: StyleProp<ViewStyle> }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      testID={NOTIFICATION_DOT_TEST_ID}
      style={[styles.dot, style]}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.danger,
      // A thin ring keeps it visible over an icon of the same colour
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
  });
