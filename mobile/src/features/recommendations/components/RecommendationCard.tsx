import { StyleSheet, Text } from "react-native";

import { CustomerActivityCard } from "@/components/CustomerActivityCard";
import { type ActivityRating } from "@/lib/ratings";
import { colors } from "@/theme/colors";

import { type Recommendation } from "../types";

type RecommendationCardProps = {
  // A reason is shown when the AI wrote one
  recommendation: Recommendation & { reason?: string | null };
  onOpen: (id: string) => void;
  // undefined: not known yet (nothing is shown); null: no reviews
  rating?: ActivityRating | null;
};

// The activity card, saying which family profiles the activity fits and, when
// the AI wrote one, why it is recommended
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
      footer={
        recommendation.reason ? (
          <Text style={styles.reason}>{recommendation.reason}</Text>
        ) : null
      }
      onPress={() => onOpen(activity.id)}
    />
  );
}

const styles = StyleSheet.create({
  reason: { color: colors.textMuted, fontSize: 13, fontStyle: "italic" },
});
