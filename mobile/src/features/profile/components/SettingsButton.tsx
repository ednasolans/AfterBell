import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";

type SettingsButtonProps = {
  onPress: () => void;
};

// The cog of the profile header
export function SettingsButton({ onPress }: Readonly<SettingsButtonProps>) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("settings")}
      onPress={onPress}
      hitSlop={8}
    >
      <Ionicons name="settings-outline" size={24} color={colors.primaryDark} />
    </Pressable>
  );
}
