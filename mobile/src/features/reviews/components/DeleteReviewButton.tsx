import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";

import { useDeleteActivityReview } from "../hooks/useDeleteActivityReview";
import { toReviewErrorMessage } from "../reviewErrors";

type DeleteReviewButtonProps = {
  reviewId: string;
  onDeleted: () => void;
};

export function DeleteReviewButton({
  reviewId,
  onDeleted,
}: Readonly<DeleteReviewButtonProps>) {
  const { t } = useTranslation();
  const remove = useDeleteActivityReview();

  // Permanent action: ask first
  function confirmDelete() {
    Alert.alert(t("deleteReview"), t("confirmDeleteReview"), [
      { text: t("keepIt"), style: "cancel" },
      {
        text: t("deleteReview"),
        style: "destructive",
        onPress: () => remove.mutate(reviewId, { onSuccess: onDeleted }),
      },
    ]);
  }

  const error = toReviewErrorMessage(
    remove.error,
    t("reviewCouldNotBeDeleted"),
  );

  return (
    <View style={styles.container}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("deleteReview")}
        accessibilityState={{
          disabled: remove.isPending,
          busy: remove.isPending,
        }}
        disabled={remove.isPending}
        onPress={confirmDelete}
        hitSlop={8}
      >
        <Text style={styles.delete}>{t("deleteReview")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", gap: 8, marginBottom: 32 },
  delete: { color: colors.danger, fontWeight: "700", fontSize: 16 },
  error: { color: colors.danger, textAlign: "center" },
});
