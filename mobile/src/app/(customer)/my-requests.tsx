import { router } from "expo-router";

import { EnrolmentChatButton } from "@/features/chat/components/StartChatButton";
import { MyEnrolmentRequestsList } from "@/features/enrolments/components/MyEnrolmentRequestsList";

export default function MyRequestsScreen() {
  return (
    <MyEnrolmentRequestsList
      renderChatAction={(requestId) => (
        <EnrolmentChatButton
          sourceId={requestId}
          onOpen={(id) =>
            router.push({
              pathname: "/conversations/[id]",
              params: { id, context: "enrolment" },
            })
          }
        />
      )}
      onExplore={() => router.navigate("/customer-home")}
      onReview={(activityId) =>
        router.push({
          pathname: "/activities/[id]/review",
          params: { id: activityId },
        })
      }
    />
  );
}
