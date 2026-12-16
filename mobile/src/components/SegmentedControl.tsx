import { Pressable, StyleSheet, Text, View } from "react-native";

import { NotificationDot } from "@/components/NotificationDot";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type SegmentedControlProps<T extends string> = {
  // dotLabel shows a dot next to the label, and is read after it
  // ("Enrolments, New enrolments")
  options: readonly { value: T; label: string; dotLabel?: string }[];
  selected: T;
  onSelect: (value: T) => void;
  // Name of the group, read by screen readers
  accessibilityLabel: string;
};

// A row of exclusive options, one of them always selected
export function SegmentedControl<T extends string>({
  options,
  selected,
  onSelect,
  accessibilityLabel,
}: Readonly<SegmentedControlProps<T>>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.switch}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map(({ value, label, dotLabel }) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityLabel={dotLabel ? `${label}, ${dotLabel}` : undefined}
          accessibilityState={{ checked: selected === value }}
          onPress={() => onSelect(value)}
          style={[styles.option, selected === value && styles.selectedOption]}
        >
          <View style={styles.labelRow}>
            <Text style={styles.optionLabel}>{label}</Text>
            {dotLabel ? <NotificationDot /> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    switch: {
      flexDirection: "row",
      marginHorizontal: 16,
      marginVertical: 8,
      padding: 4,
      gap: 4,
      borderRadius: 16,
      backgroundColor: colors.surfaceMuted,
    },
    option: {
      flex: 1,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
    },
    selectedOption: { backgroundColor: colors.primarySoft },
    labelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    optionLabel: { color: colors.primaryDark, fontWeight: "700" },
  });
