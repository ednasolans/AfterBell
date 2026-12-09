import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type SelectOption } from "@/components/Select";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type OptionListProps<T extends string> = {
  title: string;
  options: readonly SelectOption<T>[];
  selected: readonly T[];
  onPress: (value: T) => void;
  // Checkboxes (several can be chosen) or radio buttons (only one)
  multiple: boolean;
};

// The options of a filter, all visible in two columns. What changes when one
// is pressed is decided by the caller.
export function OptionList<T extends string>({
  title,
  options,
  selected,
  onPress,
  multiple,
}: Readonly<OptionListProps<T>>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.options}>
        {options.map((option) => {
          const isSelected = selected.includes(option.value);
          return (
            <Pressable
              key={option.value}
              accessibilityRole={multiple ? "checkbox" : "radio"}
              accessibilityLabel={option.label}
              accessibilityState={
                multiple ? { checked: isSelected } : { selected: isSelected }
              }
              onPress={() => onPress(option.value)}
              style={styles.option}
            >
              <Ionicons
                name={optionIcon(multiple, isSelected)}
                size={22}
                color={isSelected ? colors.primary : colors.textMuted}
              />
              <Text style={styles.label}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function optionIcon(multiple: boolean, isSelected: boolean) {
  if (multiple) {
    return isSelected ? "checkbox" : "square-outline";
  }
  return isSelected ? "radio-button-on" : "radio-button-off";
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    title: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
      marginBottom: 8,
    },
    options: { flexDirection: "row", flexWrap: "wrap" },
    option: {
      width: "50%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 8,
    },
    label: { color: colors.text, fontSize: 15, flexShrink: 1 },
  });
