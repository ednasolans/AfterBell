import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { type Activity } from "@/lib/activity";
import { ACTIVITY_STATUS_LABEL_KEYS } from "@/lib/activityStatus";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useChangeActivityStatus } from "../hooks/useChangeActivityStatus";
import { usePublicationIssues } from "../hooks/usePublicationIssues";
import { toSaveErrorMessage } from "../saveErrors";
import { PUBLICATION_ISSUE_LABEL_KEYS } from "../types";

type PublicationPanelProps = {
  activity: Activity;
  // Publishing uses the saved activity, so the form must be saved first
  hasUnsavedChanges?: boolean;
};

// Shows whether customers can see the activity and lets the provider publish
// or unpublish it. Before publishing, it lists everything that is missing.
export function PublicationPanel({
  activity,
  hasUnsavedChanges = false,
}: Readonly<PublicationPanelProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const changeStatus = useChangeActivityStatus();
  const isPublished = activity.status === "published";

  function confirmPublish() {
    Alert.alert(
      t("publishActivity"),
      t("confirmPublishActivityDescription", { title: activity.title }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("publish"),
          onPress: () =>
            changeStatus.mutate({ id: activity.id, status: "published" }),
        },
      ],
    );
  }

  function confirmUnpublish() {
    Alert.alert(
      t("unpublishActivity"),
      t("confirmUnpublishActivityDescription", { title: activity.title }),
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("unpublish"),
          style: "destructive",
          onPress: () =>
            changeStatus.mutate({ id: activity.id, status: "draft" }),
        },
      ],
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t("publication")}
        </Text>
        <View style={[styles.status, isPublished && styles.statusPublished]}>
          <Text
            style={[
              styles.statusText,
              isPublished && styles.statusTextPublished,
            ]}
          >
            {t(ACTIVITY_STATUS_LABEL_KEYS[activity.status])}
          </Text>
        </View>
      </View>

      {isPublished ? (
        <>
          <Text style={styles.text}>{t("customersCanSeeThisActivity")}</Text>
          <LoadingButton
            label={t("unpublish")}
            variant="outline"
            onPress={confirmUnpublish}
            loading={changeStatus.isPending}
          />
        </>
      ) : (
        <DraftContent
          activityId={activity.id}
          onPublish={confirmPublish}
          isPublishing={changeStatus.isPending}
          hasUnsavedChanges={hasUnsavedChanges}
        />
      )}

      {changeStatus.isSuccess ? (
        <Text style={styles.success}>
          {changeStatus.variables.status === "published"
            ? t("yourActivityIsNowPublished")
            : t("yourActivityIsNoLongerVisibleTo")}
        </Text>
      ) : null}
      {changeStatus.isError ? (
        <Text style={styles.error}>
          {toSaveErrorMessage(
            changeStatus.error,
            t("theStatusCouldNotBeChangedPlease"),
          )}
        </Text>
      ) : null}
    </View>
  );
}

type DraftContentProps = {
  activityId: string;
  onPublish: () => void;
  isPublishing: boolean;
  hasUnsavedChanges: boolean;
};

// A draft can be published only when nothing is missing
function DraftContent({
  activityId,
  onPublish,
  isPublishing,
  hasUnsavedChanges,
}: Readonly<DraftContentProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const issues = usePublicationIssues(activityId);

  if (issues.isPending) {
    return <Text style={styles.text}>{t("checkingWhatIsMissing")}</Text>;
  }

  if (issues.isError) {
    return (
      <View style={styles.row}>
        <Text style={styles.error}>{t("weCouldNotCheckIfItCan")}</Text>
        <Pressable
          onPress={() => issues.refetch()}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={styles.link}>{t("retry")}</Text>
        </Pressable>
      </View>
    );
  }

  if (issues.data.length > 0) {
    return (
      <View style={styles.issues}>
        <Text style={styles.text}>
          {t("customersCannotSeeThisActivityYetBefore")}
        </Text>
        {issues.data.map((issue) => (
          <Text key={issue} style={styles.issue}>
            {`• ${t(PUBLICATION_ISSUE_LABEL_KEYS[issue])}`}
          </Text>
        ))}
        <Text style={styles.hint}>{t("saveYourChangesAndThisListWill")}</Text>
      </View>
    );
  }

  return (
    <>
      <Text style={styles.text}>
        {t("customersCannotSeeThisActivityYetIt")}
      </Text>
      <LoadingButton
        label={t("publish")}
        onPress={onPublish}
        loading={isPublishing}
        disabled={hasUnsavedChanges}
      />
      {hasUnsavedChanges ? (
        <Text style={styles.hint}>{t("saveYourChangesBeforePublishing")}</Text>
      ) : null}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    panel: {
      gap: 10,
      padding: 15,
      marginBottom: 18,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    title: { color: colors.text, fontSize: 17, fontWeight: "800" },
    status: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 9,
      backgroundColor: colors.surfaceMuted,
    },
    statusPublished: { backgroundColor: colors.primarySoft },
    statusText: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
    statusTextPublished: { color: colors.primaryDark },
    text: { color: colors.textMuted, lineHeight: 20 },
    issues: { gap: 6 },
    issue: { color: colors.text, lineHeight: 20 },
    hint: { color: colors.textMuted, fontSize: 12, fontStyle: "italic" },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    link: { color: colors.primaryDark, fontWeight: "700" },
    success: { color: colors.primaryDark, fontWeight: "700" },
    error: { color: colors.danger },
  });
