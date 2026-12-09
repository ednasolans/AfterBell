import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  type ConsentResult,
  useNotificationConsent,
} from "../hooks/useNotificationConsent";

function noticeKey(failed: boolean, result: ConsentResult | undefined) {
  if (failed) return "notificationsSaveFailed";
  if (result === "denied") return "notificationsDenied";
  if (result === "unsupported") return "notificationsUnsupported";
  return null;
}

// Consent for the notifications of new activities (#162). They are off until
// the user turns them on here; nothing is sent without it.
export function NotificationConsentCard() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { enabled, isLoading, isSaving, result, error, setEnabled } =
    useNotificationConsent();
  const notice = noticeKey(error !== null, result);

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.title}>{t("notifications")}</Text>
        {isLoading || isSaving ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Switch
            accessibilityLabel={t("notifications")}
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        )}
      </View>
      <Text style={styles.text}>{t("notificationsConsentText")}</Text>
      {notice && <Text style={styles.notice}>{t(notice)}</Text>}
      {result === "denied" && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void Linking.openSettings()}
        >
          <Text style={styles.link}>{t("openSettings")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 8,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { color: colors.text, fontSize: 16, fontWeight: "600" },
    text: { color: colors.textMuted, fontSize: 14 },
    notice: { color: colors.danger, fontSize: 14 },
    link: { color: colors.primaryDark, fontSize: 14, fontWeight: "600" },
  });
