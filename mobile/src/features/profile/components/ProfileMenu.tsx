import { Ionicons } from "@expo/vector-icons";
import { type ComponentProps } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import LogoutButton from "@/components/LogoutButton";
import { colors } from "@/theme/colors";

type IconName = ComponentProps<typeof Ionicons>["name"];

type ProfileMenuProps = {
  onOpenFamilyProfiles: () => void;
  onOpenFavourites: () => void;
  onOpenRequests: () => void;
};

// Entry point of the customer's own data. Issue #219 will turn it into tabs
export function ProfileMenu({
  onOpenFamilyProfiles,
  onOpenFavourites,
  onOpenRequests,
}: Readonly<ProfileMenuProps>) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <MenuRow
          icon="people-outline"
          label="Family profiles"
          onPress={onOpenFamilyProfiles}
        />
        <MenuRow
          icon="heart-outline"
          label="Favourites"
          onPress={onOpenFavourites}
        />
        <MenuRow
          icon="document-text-outline"
          label="My requests"
          onPress={onOpenRequests}
        />
      </View>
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

const styles = StyleSheet.create({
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
