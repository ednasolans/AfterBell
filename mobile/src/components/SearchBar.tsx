import { Ionicons } from "@expo/vector-icons";
import { type Ref } from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  View,
} from "react-native";

import { SEARCH_MAX_LENGTH } from "@/lib/searchText";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type SearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  // The keyboard's search key: search at once, without waiting for the pause
  onSubmit: () => void;
  onClear: () => void;
  placeholder: string;
  accessibilityLabel: string;
  // To focus the input from outside
  ref?: Ref<TextInputInstance>;
};

export function SearchBar({
  value,
  onChangeText,
  onSubmit,
  onClear,
  placeholder,
  accessibilityLabel,
  ref,
}: Readonly<SearchBarProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.bar}>
      <Ionicons name="search" size={20} color={colors.primaryDark} />
      <TextInput
        ref={ref}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        autoCorrect={false}
        // One more than the limit, so the "too long" message can be seen
        maxLength={SEARCH_MAX_LENGTH + 1}
        accessibilityLabel={accessibilityLabel}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("clearSearch")}
          onPress={onClear}
          hitSlop={8}
        >
          <Ionicons name="close-circle" size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      paddingHorizontal: 14,
      marginHorizontal: 16,
      marginTop: 12,
      // Outside the list, so the cards never touch the bar when scrolling
      marginBottom: 8,
    },
    input: { flex: 1, paddingVertical: 14, fontSize: 15, color: colors.text },
  });
