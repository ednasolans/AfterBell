import { router, useLocalSearchParams } from "expo-router";

import { CatalogActivityDetail } from "@/features/catalog/components/CatalogActivityDetail";
import { RequestEnrolment } from "@/features/enrolments/components/RequestEnrolment";
import { ActivityReviewsSection } from "@/features/reviews/components/ActivityReviewsSection";
import { MyActivityReviewSection } from "@/features/reviews/components/MyActivityReviewSection";

export default function ActivityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <CatalogActivityDetail
      id={id}
      renderFooter={({ activity, enrolledCount }) => (
        <>
          <RequestEnrolment
            activity={activity}
            enrolledCount={enrolledCount}
            onAddProfile={() => router.push("/family-profile-form")}
            onOpenRequests={() =>
              router.navigate({
                pathname: "/profile",
                params: { tab: "requests" },
              })
            }
          />
          <MyActivityReviewSection
            activityId={activity.id}
            onOpenReview={() =>
              router.push({
                pathname: "/activities/[id]/review",
                params: { id: activity.id },
              })
            }
          />
          <ActivityReviewsSection
            activityId={activity.id}
            onSeeAll={() =>
              router.push({
                pathname: "/activities/[id]/reviews",
                params: { id: activity.id },
              })
            }
          />
        </>
      )}
    />
  );
}
