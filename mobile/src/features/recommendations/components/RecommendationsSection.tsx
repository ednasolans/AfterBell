import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AiLabel } from "@/components/AiLabel";
import { ErrorView } from "@/components/ErrorView";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useAiRecommendations } from "../hooks/useAiRecommendations";
import { RecommendationCard } from "./RecommendationCard";
import {
  type RecommendationActionHandlers,
  RecommendationsStatus,
} from "./RecommendationsStatus";

// Wide enough to read the card, narrow enough to show that the row scrolls
const CARD_WIDTH = 280;

type RecommendationsSectionProps = {
  // The profile the customer is exploring for: its activities go first
  profileId: string | null;
  // false while the active profile is not known yet, so nothing is asked twice
  profileReady?: boolean;
  onOpen: (id: string) => void;
  onSeeAll: () => void;
  // What to do when there are no recommendations (set the town, add a profile…)
  actions: RecommendationActionHandlers;
};

// "Recommended for you" on the home of the customer: a row of the activities
// that fit the family, reordered by the AI with a reason each (#191). When the
// AI cannot answer, the list comes in the order of the rules, with no reasons
// and no AI label. Without recommendations, it says why and what to do (#109).
export function RecommendationsSection({
  profileId,
  profileReady = true,
  onOpen,
  onSeeAll,
  actions,
}: Readonly<RecommendationsSectionProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const recommendations = useAiRecommendations(profileId, profileReady);
  const ratings = useActivityRatings(
    recommendations.data?.recommendations.map((item) => item.activity.id) ?? [],
  );

  if (recommendations.isPending) {
    return (
      <View style={styles.section}>
        <SectionTitle />
        <ActivityIndicator
          style={styles.loading}
          accessibilityLabel={t("loadingRecommendations")}
        />
      </View>
    );
  }

  if (!recommendations.data) {
    return (
      <View style={styles.section}>
        <SectionTitle />
        <ErrorView
          message={t("yourRecommendationsCouldNotBeLoaded")}
          onRetry={() => void recommendations.refetch()}
        />
      </View>
    );
  }

  // The status says whether data is missing or nothing fits
  const { status, source, recommendations: items } = recommendations.data;
  if (status !== "OK") {
    return (
      <View style={styles.section}>
        <SectionTitle />
        <RecommendationsStatus status={status} actions={actions} />
      </View>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <SectionTitle ai={source === "ai"} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("seeAllRecommendations")}
          onPress={onSeeAll}
          hitSlop={8}
        >
          <Text style={styles.seeAll}>{t("seeAll")}</Text>
        </Pressable>
      </View>
      <FlatList
        testID="recommendations-row"
        horizontal
        showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={(item) => item.activity.id}
        ItemSeparatorComponent={Separator}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <RecommendationCard
              recommendation={item}
              onOpen={onOpen}
              rating={ratingOf(ratings, item.activity.id)}
            />
          </View>
        )}
      />
    </View>
  );
}

// The AI label only appears when the AI reordered the list
function SectionTitle({ ai = false }: Readonly<{ ai?: boolean }>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={styles.titleGroup}>
      <Text style={styles.title} accessibilityRole="header">
        {t("recommendedForYou")}
      </Text>
      {ai ? <AiLabel text={t("ai")} /> : null}
    </View>
  );
}

function Separator() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.separator} />;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: { marginBottom: 8 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    titleGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 10,
    },
    title: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800",
    },
    seeAll: { color: colors.primaryDark, fontWeight: "700", marginBottom: 10 },
    loading: { paddingVertical: 24 },
    card: { width: CARD_WIDTH },
    separator: { width: 12 },
  });
