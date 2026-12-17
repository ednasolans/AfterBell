import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { cardStyle } from "@/theme/card";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useMyActivityReview } from "../hooks/useMyActivityReview";
import { StarRating } from "./StarRating";

type MyActivityReviewSectionProps = {
  activityId: string;
  // Opens the screen to write or edit the review
  onOpenReview: () => void;
};

function LinkButton({
  label,
  onPress,
}: Readonly<{ label: string; onPress: () => void }>) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

// The review part of the activity detail: what the family can do with its
// review of this activity. It shows nothing when the family cannot review.
export function MyActivityReviewSection({
  activityId,
  onOpenReview,
}: Readonly<MyActivityReviewSectionProps>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const query = useMyActivityReview(activityId);

  function renderContent() {
    if (query.isPending) {
      return <ActivityIndicator color={colors.primary} />;
    }
    if (query.isError) {
      return (
        <View>
          <Text style={styles.text}>{t("yourReviewCouldNotBeLoaded")}</Text>
          <LinkButton label={t("tryAgain")} onPress={() => query.refetch()} />
        </View>
      );
    }

    const { review, canReview } = query.data;
    if (review === null) {
      return canReview ? (
        <>
          <Text style={styles.text}>
            {t("yourFamilyWasAcceptedShareYourOpinion")}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenReview}
            style={styles.button}
          >
            <Text style={styles.buttonText}>{t("writeAReview")}</Text>
          </Pressable>
        </>
      ) : null;
    }
    if (!review.isMine) {
      return (
        <Text style={styles.text}>{t("yourFamilyHasAlreadyReviewed")}</Text>
      );
    }
    return (
      <>
        <StarRating value={review.rating} />
        {review.body ? <Text style={styles.body}>{review.body}</Text> : null}
        <LinkButton label={t("editReview")} onPress={onOpenReview} />
      </>
    );
  }

  const content = renderContent();
  if (content === null) {
    return null;
  }
  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {t("yourReview")}
      </Text>
      {content}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { ...cardStyle(colors), marginTop: 16, gap: 10 },
    title: { fontSize: 17, fontWeight: "800", color: colors.text },
    text: { color: colors.textMuted, lineHeight: 21 },
    body: { color: colors.text, lineHeight: 21 },
    link: { color: colors.primaryDark, fontWeight: "700", marginTop: 4 },
    button: {
      paddingVertical: 14,
      borderRadius: 14,
      alignItems: "center",
      backgroundColor: colors.primary,
    },
    buttonText: { color: colors.white, fontSize: 16, fontWeight: "600" },
  });
