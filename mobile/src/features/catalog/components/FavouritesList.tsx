import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";
import { ratingOf, useActivityRatings } from "@/lib/useActivityRatings";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useFavouritesProfileId } from "../favouritesProfile";
import { useFavourites } from "../hooks/useFavourites";
import { CatalogActivityCard } from "./CatalogActivityCard";

type FavouritesListProps = {
  onOpen: (id: string) => void;
  onExplore: () => void;
};

// The activities saved for the active family profile. The ones that can no
// longer be opened stay, marked, so they do not disappear without notice.
export function FavouritesList({
  onOpen,
  onExplore,
}: Readonly<FavouritesListProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const favourites = useFavourites();
  const profileId = useFavouritesProfileId();
  // The activities that cannot be opened have no reviews to read
  const ratings = useActivityRatings(
    favourites.data
      ?.filter((item) => item.available)
      .map((item) => item.activity.id) ?? [],
  );

  if (!profileId) {
    return (
      <View style={styles.empty}>
        <Ionicons name="heart-outline" size={32} color={colors.textMuted} />
        <Text style={styles.emptyText}>
          {t("addAFamilyProfileToSaveFavourites")}
        </Text>
      </View>
    );
  }

  if (favourites.isPending) {
    return <LoadingView />;
  }

  if (favourites.isError) {
    return (
      <ErrorView
        message={t("yourFavouritesCouldNotBeLoaded")}
        onRetry={() => favourites.refetch()}
      />
    );
  }

  return (
    <FlatList
      testID="favourites-list"
      style={styles.list}
      contentContainerStyle={styles.container}
      data={favourites.data}
      keyExtractor={(item) => item.activity.id}
      refreshing={favourites.isRefetching}
      onRefresh={() => favourites.refetch()}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Ionicons name="heart-outline" size={32} color={colors.textMuted} />
          <Text style={styles.emptyText}>
            {t("youHaveNotSavedAnyActivitiesYet")}
          </Text>
          <Pressable accessibilityRole="button" onPress={onExplore}>
            <Text style={styles.link}>{t("browseActivities")}</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => (
        <CatalogActivityCard
          activity={item.activity}
          providerName={item.providerName}
          isFavourite
          unavailable={!item.available}
          rating={
            item.available ? ratingOf(ratings, item.activity.id) : undefined
          }
          onPress={() => onOpen(item.activity.id)}
        />
      )}
    />
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: { backgroundColor: colors.background },
    container: { padding: 16, paddingTop: 8 },
    empty: { alignItems: "center", gap: 8, marginTop: 32 },
    emptyText: { color: colors.textMuted },
    link: { color: colors.primaryDark, fontWeight: "700" },
  });
