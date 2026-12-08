import { router } from "expo-router";

import { MyEnrolmentRequestsList } from "@/features/enrolments/components/MyEnrolmentRequestsList";

export default function MyRequestsScreen() {
  return (
    <MyEnrolmentRequestsList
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
