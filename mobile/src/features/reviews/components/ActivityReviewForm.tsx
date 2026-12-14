import { useTranslation } from "react-i18next";
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";

import { FormSubmit } from "@/components/FormSubmit";
import { PhotosEditor } from "@/components/PhotosEditor";
import { TextField } from "@/components/TextField";
import { hasErrors } from "@/lib/validation";
import { colors } from "@/theme/colors";

import { useActivityReviewForm } from "../hooks/useActivityReviewForm";
import { toReviewErrorMessage } from "../reviewErrors";
import {
  REVIEW_PHOTOS_BUCKET,
  type ActivityReviewForm as ActivityReviewFormValues,
} from "../types";
import { MAX_REVIEW_PHOTOS } from "../validation";
import { StarRating } from "./StarRating";

type ActivityReviewFormProps = {
  // Starting values: empty to write a review, the saved review to edit it
  initialForm?: ActivityReviewFormValues;
  submitLabel: string;
  // Saves the review (e.g. mutateAsync of a mutation); it must throw if saving fails
  onSubmit: (form: ActivityReviewFormValues) => Promise<unknown>;
  isSaving: boolean;
  // Why the last save failed, or null
  saveError: Error | null;
  onSaved?: () => void;
  // Content under the save button, e.g. the delete button when editing
  children?: ReactNode;
};

export function ActivityReviewForm({
  initialForm,
  submitLabel,
  onSubmit,
  isSaving,
  saveError,
  onSaved,
  children,
}: Readonly<ActivityReviewFormProps>) {
  const { t } = useTranslation();
  const { form, updateField, errors, submit } = useActivityReviewForm({
    initialForm,
    onSubmit,
  });

  async function handleSave() {
    if (await submit()) {
      onSaved?.();
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title} accessibilityRole="header">
        {initialForm ? t("editYourReview") : t("writeAReview")}
      </Text>

      <StarRating
        label={t("rating")}
        value={form.rating}
        onChange={(rating) => updateField("rating", rating)}
        error={errors.rating}
      />
      <TextField
        label={t("yourOpinionOptional")}
        value={form.body}
        onChangeText={(text) => updateField("body", text)}
        error={errors.body}
        multiline
      />
      <PhotosEditor
        photos={form.photos}
        onChange={(photos) => updateField("photos", photos)}
        title={t("itemPhotos")}
        help={t("reviewPhotosHelp", { max: MAX_REVIEW_PHOTOS })}
        max={MAX_REVIEW_PHOTOS}
        bucket={REVIEW_PHOTOS_BUCKET}
        error={errors.photos}
      />

      <FormSubmit
        label={submitLabel}
        onPress={handleSave}
        isSaving={isSaving}
        hasFieldErrors={hasErrors(errors)}
        saveError={toReviewErrorMessage(saveError, t("reviewCouldNotBeSaved"))}
      />
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 8,
    backgroundColor: colors.background,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 20,
  },
});
