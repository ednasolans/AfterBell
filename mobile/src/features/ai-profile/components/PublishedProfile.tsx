import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import LoadingButton from "@/components/LoadingButton";

import { type ProviderProfile } from "../types";
import { ProfileStatusBadge } from "./ProfileStatusBadge";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type PublishedProfileProps = {
  profile: ProviderProfile;
  onEdit: () => void;
};

export function PublishedProfile({ profile, onEdit }: Readonly<PublishedProfileProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <View style={styles.statusRow}>
        <View style={styles.icon}>
          <Ionicons
            name="checkmark-circle-outline"
            size={25}
            color={colors.primaryDark}
          />
        </View>
        <ProfileStatusBadge status="approved" />
      </View>
      <Text style={styles.headline}>{profile.headline}</Text>
      <Text style={styles.description}>{profile.description}</Text>
      <Text style={styles.hint}>{t("familiesCanSeeThisProfileIfYou")}</Text>
      <LoadingButton label={t("editText")} onPress={onEdit} variant="outline" />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginTop: 10,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 18,
    },
    icon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primarySoft,
    },
    headline: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      marginBottom: 8,
    },
    description: {
      fontSize: 16,
      lineHeight: 23,
      color: colors.textMuted,
      marginBottom: 16,
    },
    hint: { color: colors.textMuted, lineHeight: 20, marginBottom: 14 },
  });
