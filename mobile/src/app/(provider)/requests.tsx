import { useTranslation } from "react-i18next";
import { router, Stack, useLocalSearchParams } from "expo-router";

import { EnrolmentChatButton } from "@/features/chat/components/StartChatButton";
import { ReceivedRequestsList } from "@/features/enrolments/components/ReceivedRequestsList";

export default function EnrolmentRequestsScreen() {
  const { t } = useTranslation();
  // Set when it is opened from the card of one activity
  const { activityId } = useLocalSearchParams<{ activityId?: string }>();

  return (
    <>
      <Stack.Screen options={{ title: t("enrolmentRequests") }} />
      <ReceivedRequestsList
        initialActivityId={activityId ?? null}
        renderChatAction={(requestId) => (
          <EnrolmentChatButton
            sourceId={requestId}
            onOpen={(id) =>
              router.push({
                pathname: "/request-conversations/[id]",
                params: { id },
              })
            }
          />
        )}
      />
    </>
  );
}
