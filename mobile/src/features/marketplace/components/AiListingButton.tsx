import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { type TranslationKey } from "@/lib/i18n/i18n";
import { resolveLanguage } from "@/lib/i18n/language";
import { type NewPhoto } from "@/lib/photos";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  generateListingFromPhoto,
  type ListingResult,
  type ListingSuggestion,
} from "../api/generateListingFromPhoto";

const STATUS_KEYS: Record<ListingResult["status"], TranslationKey> = {
  READY: "aiListingReview",
  NOT_RECOGNISED: "aiListingNotRecognised",
  RATE_LIMITED: "aiListingRateLimited",
  UNAVAILABLE: "aiListingUnavailable",
};

type AiListingButtonProps = {
  photo: NewPhoto;
  onSuggestion: (listing: ListingSuggestion) => void;
};

// Asks the AI to describe the photo (#187). The suggestion only fills the
// empty fields: the seller reviews the form and publishes it.
export function AiListingButton({
  photo,
  onSuggestion,
}: Readonly<AiListingButtonProps>) {
  const styles = useThemedStyles(createStyles);
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<ListingResult["status"] | null>(null);

  async function handlePress() {
    setLoading(true);
    setStatus(null);
    try {
      const locale = resolveLanguage(i18n.resolvedLanguage, []);
      const result = await generateListingFromPhoto(photo, locale);
      if (result.status === "READY") {
        onSuggestion(result.listing);
      }
      setStatus(result.status);
    } catch {
      setStatus("UNAVAILABLE");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <LoadingButton
        label={t("fillInWithAi")}
        onPress={handlePress}
        loading={loading}
        variant="outline"
      />
      {status ? (
        <Text style={status === "READY" ? styles.hint : styles.notice}>
          {t(STATUS_KEYS[status])}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { gap: 8 },
    hint: { color: colors.textMuted, fontSize: 14 },
    notice: { color: colors.danger, fontSize: 14 },
  });
