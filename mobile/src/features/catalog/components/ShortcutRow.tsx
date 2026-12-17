import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { CATEGORY_TINTS } from "@/lib/activityVisuals";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type Shortcut = { value: string; label: string; icon: IconName };

type ShortcutRowProps = {
  options: readonly Shortcut[];
  // Values of the filters now
  selected: readonly string[];
  // Adds the value to the filters, or removes it if it was there
  onToggle: (value: string) => void;
  // Few options: share the full width, with no sideways scroll
  fill?: boolean;
};

// A sideways row of icon pills under the search bar
export function ShortcutRow({
  options,
  selected,
  onToggle,
  fill = false,
}: Readonly<ShortcutRowProps>) {
  const styles = useThemedStyles(createStyles);

  const items = (
    <>
      {options.map((option, index) => {
        const isSelected = selected.includes(option.value);
        const tint = CATEGORY_TINTS[index % CATEGORY_TINTS.length];
        return (
          <Pressable
            key={option.value}
            accessibilityRole="checkbox"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: isSelected }}
            onPress={() => onToggle(option.value)}
            style={[styles.item, fill && styles.itemFill]}
          >
            <View
              style={[
                styles.icon,
                { backgroundColor: tint.background },
                isSelected && styles.iconSelected,
              ]}
            >
              <Ionicons name={option.icon} size={24} color={tint.icon} />
            </View>
            <Text
              style={[styles.label, isSelected && styles.labelSelected]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </>
  );

  if (fill) return <View style={[styles.row, styles.rowFill]}>{items}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroll}
    >
      {items}
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    // A horizontal ScrollView can shrink by default: on short screens the list
    // below would be drawn over the icons
    scroll: { flexGrow: 0, flexShrink: 0 },
    row: { gap: 14, paddingHorizontal: 16, paddingBottom: 8 },
    item: { alignItems: "center", gap: 6, width: 68 },
    rowFill: { flexDirection: "row" },
    itemFill: { flex: 1, width: undefined },
    icon: {
      width: 54,
      height: 54,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
    },
    iconSelected: { borderColor: colors.primary },
    label: { color: colors.text, fontSize: 12, fontWeight: "600" },
    labelSelected: { color: colors.primaryDark, fontWeight: "800" },
  });
