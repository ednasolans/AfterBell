import { useTranslation } from "react-i18next";
import { Stack, useLocalSearchParams } from "expo-router";

import { ReceivedRequestsList } from "@/features/enrolments/components/ReceivedRequestsList";

export default function EnrolmentRequestsScreen() {
  const { t } = useTranslation();
  // Set when it is opened from the card of one activity
  const { activityId } = useLocalSearchParams<{ activityId?: string }>();

  return (
    <>
      <Stack.Screen options={{ title: t("enrolmentRequests") }} />
      <ReceivedRequestsList initialActivityId={activityId ?? null} />
    </>
  );
}
