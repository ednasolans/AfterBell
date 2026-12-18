import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { confirmAction } from "@/lib/confirm";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useJoinFamily } from "../hooks/useFamilyInvitation";
import { toInvitationErrorMessage } from "../invitationErrors";

type JoinFamilyProps = {
  token: string;
  // After joining: the screen decides where to go
  onJoined: () => void;
  onCancel: () => void;
};

// Opened from an invitation link: the customer confirms and joins the family
export function JoinFamily({
  token,
  onJoined,
  onCancel,
}: Readonly<JoinFamilyProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const join = useJoinFamily();
  const error = toInvitationErrorMessage(join.error);

  async function handleJoin() {
    const confirmed = await confirmAction({
      title: t("joinThisFamily"),
      message: t("youWillShareTheFamilyProfiles"),
      confirmLabel: t("join"),
      cancelLabel: t("cancel"),
    });
    if (!confirmed) return;
    join.mutate(token, { onSuccess: onJoined });
  }

  return (
    <View style={styles.container}>
      <Ionicons name="people-outline" size={48} color={colors.primaryDark} />
      <Text style={styles.title} accessibilityRole="header">
        {t("youHaveBeenInvitedToAFamily")}
      </Text>
      <Text style={styles.text}>{t("youWillShareTheFamilyProfiles")}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <LoadingButton
        label={t("joinFamily")}
        onPress={() => void handleJoin()}
        loading={join.isPending}
        style={styles.button}
      />
      <LoadingButton
        label={t("notNow")}
        variant="outline"
        onPress={onCancel}
        disabled={join.isPending}
        style={styles.button}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
      gap: 12,
      backgroundColor: colors.background,
    },
    title: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800",
      textAlign: "center",
    },
    text: { color: colors.textMuted, textAlign: "center", lineHeight: 21 },
    error: { color: colors.danger, textAlign: "center" },
    button: { alignSelf: "stretch" },
  });
