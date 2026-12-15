import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useInviteToFamily } from "../hooks/useFamilyInvitation";

// Shares a link so another adult (e.g. the other parent) joins the family
export function InviteToFamilyCard() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const invite = useInviteToFamily();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons
          name="person-add-outline"
          size={20}
          color={colors.primaryDark}
        />
        <Text style={styles.title} accessibilityRole="header">
          {t("inviteToYourFamily")}
        </Text>
      </View>
      <Text style={styles.text}>{t("shareALinkWithAnotherAdult")}</Text>
      {invite.isError ? (
        <Text style={styles.error}>{t("theInvitationCouldNotBeCreated")}</Text>
      ) : null}
      <LoadingButton
        label={t("shareInvitationLink")}
        variant="outline"
        onPress={() => invite.mutate()}
        loading={invite.isPending}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      padding: 16,
      gap: 8,
      marginBottom: 16,
    },
    header: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { color: colors.text, fontSize: 17, fontWeight: "800" },
    text: { color: colors.textMuted },
    error: { color: colors.danger },
  });
