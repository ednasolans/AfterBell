import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import LoadingButton from "@/components/LoadingButton";
import { useAuthStyles } from "@/features/auth/authStyles";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

// Cover screen: the entry point for users without a session.
// Signed-in users never see it: AuthGate sends them to their own area.
export default function Index() {
  const styles = useThemedStyles(createStyles);
  const authStyles = useAuthStyles();
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <View style={authStyles.container}>
      <View style={styles.brandMark}>
        <Text style={styles.brandMarkText}>A</Text>
      </View>
      <Text style={authStyles.title}>AfterBell</Text>
      <Text style={styles.tagline}>{t("discoverSomethingGreatToDoToday")}</Text>

      <LoadingButton label={t("logIn")} onPress={() => router.push("/login")} />
      <LoadingButton
        label={t("signUp")}
        variant="outline"
        onPress={() => router.push("/sign-up")}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    brandMark: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    brandMarkText: { color: colors.white, fontSize: 28, fontWeight: "800" },
    tagline: {
      marginBottom: 16,
      color: colors.textMuted,
      fontSize: 16,
      lineHeight: 23,
    },
  });
