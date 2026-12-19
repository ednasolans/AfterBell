import { useTranslation } from "react-i18next";
import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";

import { toActivityForm } from "../api/toActivityForm";
import { useActivity } from "../hooks/useActivity";
import { useUpdateActivity } from "../hooks/useUpdateActivity";
import { ActivityForm } from "./ActivityForm";
import { PublicationPanel } from "./PublicationPanel";

type EditActivityProps = {
  id: string;
  onSaved?: () => void;
};

export function EditActivity({ id, onSaved }: Readonly<EditActivityProps>) {
  const { t } = useTranslation();
  const activity = useActivity(id);
  const updateActivity = useUpdateActivity();

  if (activity.isPending) {
    return <LoadingView />;
  }

  if (activity.isError) {
    return (
      <ErrorView
        message={t("theActivityCouldNotBeLoaded")}
        onRetry={() => activity.refetch()}
      />
    );
  }

  return (
    <ActivityForm
      initialForm={toActivityForm(activity.data)}
      isPublished={activity.data.status === "published"}
      submitLabel={t("saveChanges")}
      onSubmit={(form) =>
        updateActivity.mutateAsync({
          id,
          form,
          previousPhotoPath: activity.data.photoPath,
        })
      }
      isSaving={updateActivity.isPending}
      saveError={updateActivity.error}
      onSaved={onSaved}
      header={({ hasUnsavedChanges }) => (
        <PublicationPanel
          activity={activity.data}
          hasUnsavedChanges={hasUnsavedChanges}
        />
      )}
    />
  );
}
