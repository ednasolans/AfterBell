import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import LoadingButton from "@/components/LoadingButton";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { confirmPublish } from "../confirmPublish";
import { type ProviderProfile } from "../types";
import { ProfileStatusBadge } from "./ProfileStatusBadge";

type DraftPreviewProps = {
  profile: ProviderProfile;
  onApprove: () => void;
  isApproving: boolean;
  approveFailed: boolean;
  onEdit: () => void;
};

// A new AI draft, shown as families will see it (#246): approving it is one
// tap plus the confirmation, and editing it is optional
export function DraftPreview({
  profile,
  onApprove,
  isApproving,
  approveFailed,
  onEdit,
}: Readonly<DraftPreviewProps>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={styles.statusRow}>
        <Ionicons
          name="sparkles-outline"
          size={22}
          color={colors.primaryDark}
        />
        <ProfileStatusBadge status={profile.status} />
      </View>
      <Text style={styles.hint}>{t("reviewTheTextWrittenByTheAi")}</Text>
      <Text style={styles.headline}>{profile.headline}</Text>
      <Text style={styles.description}>{profile.description}</Text>
      {approveFailed ? (
        <Text style={styles.error}>
          {t("yourProfileCouldNotBePublishedPlease")}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <LoadingButton
          label={t("approveAndPublish")}
          onPress={() => confirmPublish(profile, onApprove)}
          loading={isApproving}
        />
        <LoadingButton
          label={t("editText")}
          onPress={onEdit}
          variant="outline"
        />
      </View>
    </View>
  );
}

// Themed, so it follows dark mode and the accent of the provider area (#263)
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginTop: 8,
      marginBottom: 12,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 12,
    },
    hint: { color: colors.textMuted, lineHeight: 20, marginBottom: 16 },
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
    actions: { gap: 8 },
    error: { color: colors.danger, textAlign: "center", marginBottom: 8 },
  });
