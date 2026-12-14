import { useLocalSearchParams } from "expo-router";

import { ActivityReviewsList } from "@/features/reviews/components/ActivityReviewsList";

export default function ActivityReviewsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <ActivityReviewsList activityId={id} />;
}
