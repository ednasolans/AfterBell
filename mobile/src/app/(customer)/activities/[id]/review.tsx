import { router, useLocalSearchParams } from "expo-router";

import { ActivityReviewEditor } from "@/features/reviews/components/ActivityReviewEditor";

export default function ActivityReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ActivityReviewEditor activityId={id} onDone={() => router.back()} />;
}
