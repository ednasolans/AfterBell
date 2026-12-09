import { useTranslation } from "react-i18next";
import { LanguageSelector } from "@/features/language/components/LanguageSelector";
import { ThemeSelector } from "@/features/profile/components/ThemeSelector";
import { Link } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import LogoutButton from "@/components/LogoutButton";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

export default function ProviderHomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>{t("providerSpace")}</Text>
      <Text style={styles.title}>{t("providerTitle")}</Text>
      <Text style={styles.subtitle}>{t("providerSubtitle")}</Text>
      <LanguageSelector />
      <ThemeSelector />
      <LogoutButton />
      <View style={styles.card}>
        <Link href="/activities" style={styles.link}>
          {t("myActivities")}
        </Link>
        <Text style={styles.cardText}>{t("manageActivities")}</Text>
      </View>
      <View style={styles.card}>
        <Link href="/requests" style={styles.link}>
          {t("enrolmentRequests")}
        </Link>
        <Text style={styles.cardText}>{t("manageRequests")}</Text>
      </View>
      <View style={styles.card}>
        <Link href="/ai-profile" style={styles.link}>
          {t("aiProfile")}
        </Link>
        <Text style={styles.cardText}>{t("createAiProfile")}</Text>
      </View>
      <View style={styles.card}>
        <Link href="/technical-sheet" style={styles.link}>
          {t("technicalSheet")}
        </Link>
        <Text style={styles.cardText}>{t("describeCentre")}</Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      padding: 24,
      gap: 12,
      backgroundColor: colors.background,
    },
    eyebrow: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
    },
    title: { color: colors.text, fontSize: 28, fontWeight: "800" },
    subtitle: { color: colors.textMuted, fontSize: 16, marginBottom: 12 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 18,
      gap: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    link: { color: colors.primaryDark, fontSize: 18, fontWeight: "800" },
    cardText: { color: colors.textMuted, lineHeight: 20 },
  });
