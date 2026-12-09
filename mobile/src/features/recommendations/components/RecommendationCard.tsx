import { CustomerActivityCard } from "@/components/CustomerActivityCard";
import { type ActivityRating } from "@/lib/ratings";

import { type Recommendation } from "../types";

type RecommendationCardProps = {
  recommendation: Recommendation;
  onOpen: (id: string) => void;
  // undefined: not known yet (nothing is shown); null: no reviews
  rating?: ActivityRating | null;
};

// The activity card, saying which family profiles the activity fits
export function RecommendationCard({
  recommendation,
  onOpen,
  rating,
}: Readonly<RecommendationCardProps>) {
  const { activity } = recommendation;
  return (
    <CustomerActivityCard
      activity={activity}
      providerName={recommendation.providerName}
      schedule={activity.schedule}
      suitableFor={recommendation.matchedProfiles.map(
        (profile) => profile.firstName,
      )}
      rating={rating}
      onPress={() => onOpen(activity.id)}
    />
  );
}
