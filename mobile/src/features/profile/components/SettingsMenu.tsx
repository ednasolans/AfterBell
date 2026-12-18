import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import LogoutButton from "@/components/LogoutButton";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type IconName = ComponentProps<typeof Ionicons>["name"];

type SettingsMenuProps = {
  settings?: ReactNode;
  onOpenFamilyProfiles: () => void;
};

// The account options of the customer: family profiles, preferences and log out
export function SettingsMenu({
  settings,
  onOpenFamilyProfiles,
}: Readonly<SettingsMenuProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <MenuRow
          icon="people-outline"
          label={t("familyProfiles")}
          onPress={onOpenFamilyProfiles}
        />
      </View>
      {settings}
      <LogoutButton />
    </ScrollView>
  );
}

type MenuRowProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
};

function MenuRow({ icon, label, onPress }: Readonly<MenuRowProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.row}
    >
      <Ionicons name={icon} size={22} color={colors.primaryDark} />
      <Text style={styles.rowText}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      padding: 16,
      gap: 16,
      backgroundColor: colors.background,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    rowText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "600" },
  });
