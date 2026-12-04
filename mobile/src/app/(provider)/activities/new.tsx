import { useTranslation } from "react-i18next";
import { router } from "expo-router";

import { ActivityForm } from "@/features/activities/components/ActivityForm";
import { useCreateActivity } from "@/features/activities/hooks/useCreateActivity";

export default function NewActivityScreen() {
  const { t } = useTranslation();
  const createActivity = useCreateActivity();

  return (
    <ActivityForm
      submitLabel={t("createActivity")}
      onSubmit={createActivity.mutateAsync}
      isSaving={createActivity.isPending}
      saveError={createActivity.error}
      onSaved={() => router.back()}
    />
  );
}
