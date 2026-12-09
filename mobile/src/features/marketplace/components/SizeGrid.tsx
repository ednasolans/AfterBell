import { Pressable, StyleSheet, Text, View } from "react-native";

import { type SelectOption } from "@/components/Select";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type SizeGridProps<T extends string> = {
  title: string;
  options: readonly SelectOption<T>[];
  selected: T | null;
  // Pressing the chosen size again clears it (null)
  onChange: (value: T | null) => void;
};

// The sizes of a filter as a grid of boxes, all visible. Only one can be chosen.
export function SizeGrid<T extends string>({
  title,
  options,
  selected,
  onChange,
}: Readonly<SizeGridProps<T>>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.grid}>
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => onChange(isSelected ? null : option.value)}
              style={[styles.box, isSelected && styles.boxSelected]}
            >
              <Text style={[styles.label, isSelected && styles.labelSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    title: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
      marginBottom: 8,
    },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    box: {
      minWidth: 56,
      height: 44,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    boxSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    label: { color: colors.text, fontSize: 15, fontWeight: "700" },
    labelSelected: { color: colors.white },
  });
