import { useTranslation } from "react-i18next";
import { useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { BrandTitle } from "@/components/BrandTitle";
import {
  CatalogSearch,
  type CatalogSearchHandle,
} from "@/features/catalog/components/CatalogSearch";
import { ExploringForCard } from "@/features/family-profiles/components/ExploringForCard";
import { useActiveProfile } from "@/features/family-profiles/context/ActiveProfileProvider";
import { useActiveProfileAges } from "@/features/family-profiles/hooks/useActiveProfileAges";
import { RecommendationsSection } from "@/features/recommendations/components/RecommendationsSection";
import { type RecommendationActionHandlers } from "@/features/recommendations/components/RecommendationsStatus";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

// Home of the customer area: who the family is exploring for, the activities
// recommended for the family, and the list and search of activities for that
// profile's age
export default function CustomerHomeScreen() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const profileAges = useActiveProfileAges();
  const activeProfile = useActiveProfile();
  const catalog = useRef<CatalogSearchHandle>(null);
  const openActivity = (id: string) =>
    router.push({ pathname: "/activities/[id]", params: { id } });
  // Without recommendations: complete the data (the screens come back here
  // after saving) or look through the activities of this screen
  const recommendationActions: RecommendationActionHandlers = {
    setTown: () => router.push("/family-location"),
    addProfile: () => router.push("/family-profile-form"),
    completeProfile: () =>
      router.push({
        pathname: "/family-profile-form",
        params: { id: activeProfile.activeProfileId ?? undefined },
      }),
    searchActivities: () => catalog.current?.focusSearch(),
    seeAllActivities: () => catalog.current?.showAll(),
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <BrandTitle />
        <ExploringForCard
          onAddProfile={() => router.push("/family-profiles")}
        />
      </View>

      <CatalogSearch
        ref={catalog}
        profileAges={profileAges}
        onOpen={openActivity}
        // Scrolls with the activities, so they have more room
        listHeader={
          <View>
            <Text style={styles.title} accessibilityRole="header">
              {t("whatShallWeExploreToday")}
            </Text>
            <RecommendationsSection
              profileId={activeProfile.activeProfileId}
              profileReady={!activeProfile.isLoading}
              onOpen={openActivity}
              onSeeAll={() => router.push("/recommendations")}
              actions={recommendationActions}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
    title: {
      color: colors.text,
      fontSize: 26,
      fontWeight: "800",
      lineHeight: 31,
      marginBottom: 4,
    },
  });
