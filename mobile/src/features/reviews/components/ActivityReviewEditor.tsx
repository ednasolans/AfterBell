import { useTranslation } from "react-i18next";
import { StyleSheet, Text } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { colors } from "@/theme/colors";

import { toActivityReviewForm } from "../api/toMyActivityReview";
import { useCreateActivityReview } from "../hooks/useCreateActivityReview";
import { useMyActivityReview } from "../hooks/useMyActivityReview";
import { useUpdateActivityReview } from "../hooks/useUpdateActivityReview";
import { ActivityReviewForm } from "./ActivityReviewForm";
import { DeleteReviewButton } from "./DeleteReviewButton";

type ActivityReviewEditorProps = {
  activityId: string;
  // The review has been saved or deleted
  onDone: () => void;
};

// The screen to write, edit or delete the review of the family for an activity
export function ActivityReviewEditor({
  activityId,
  onDone,
}: Readonly<ActivityReviewEditorProps>) {
  const { t } = useTranslation();
  const query = useMyActivityReview(activityId);
  const create = useCreateActivityReview();
  const update = useUpdateActivityReview();

  if (query.isPending) {
    return <LoadingView />;
  }
  if (query.isError) {
    return (
      <ErrorView
        message={t("yourReviewCouldNotBeLoaded")}
        onRetry={() => query.refetch()}
      />
    );
  }

  const { review, canReview } = query.data;
  if (review === null && !canReview) {
    return (
      <Text style={styles.message}>{t("onlyAcceptedFamiliesCanReview")}</Text>
    );
  }
  if (review && !review.isMine) {
    return (
      <Text style={styles.message}>{t("yourFamilyHasAlreadyReviewed")}</Text>
    );
  }

  if (review) {
    return (
      <ActivityReviewForm
        initialForm={toActivityReviewForm(review)}
        submitLabel={t("saveChanges")}
        onSubmit={(form) =>
          update.mutateAsync({
            reviewId: review.id,
            form,
            previousPhotos: review.photoPaths,
          })
        }
        isSaving={update.isPending}
        saveError={update.error}
        onSaved={onDone}
      >
        <DeleteReviewButton reviewId={review.id} onDeleted={onDone} />
      </ActivityReviewForm>
    );
  }

  return (
    <ActivityReviewForm
      submitLabel={t("publishReview")}
      onSubmit={(form) => create.mutateAsync({ activityId, form })}
      isSaving={create.isPending}
      saveError={create.error}
      onSaved={onDone}
    />
  );
}

const styles = StyleSheet.create({
  message: {
    color: colors.textMuted,
    textAlign: "center",
    padding: 24,
    lineHeight: 21,
  },
});
