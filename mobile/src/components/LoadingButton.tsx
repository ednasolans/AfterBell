import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type Props = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  // Cannot be pressed, without the spinner
  disabled?: boolean;
  variant?: "primary" | "outline";
  style?: StyleProp<ViewStyle>;
};

export default function LoadingButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = "primary",
  style,
}: Readonly<Props>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isPrimary = variant === "primary";

  return (
    <Pressable
      style={[
        styles.base,
        isPrimary ? styles.primary : styles.outline,
        (loading || disabled) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: loading || disabled, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator
          color={isPrimary ? colors.white : colors.primaryDark}
        />
      ) : (
        <Text
          style={[
            styles.text,
            isPrimary ? styles.textPrimary : styles.textOutline,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    base: { padding: 15, borderRadius: 14, alignItems: "center" },
    primary: { backgroundColor: colors.primary },
    outline: { borderWidth: 1, borderColor: colors.primary },
    disabled: { opacity: 0.6 },
    text: { fontWeight: "600", fontSize: 16 },
    textPrimary: { color: colors.white },
    textOutline: { color: colors.primaryDark },
  });
