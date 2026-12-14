import { Pressable, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string }[];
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
      {options.map(({ value, label }) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: selected === value }}
          onPress={() => onSelect(value)}
          style={[styles.option, selected === value && styles.selectedOption]}
        >
          <Text style={styles.optionLabel}>{label}</Text>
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
    optionLabel: { color: colors.primaryDark, fontWeight: "700" },
  });
