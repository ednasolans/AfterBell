import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { FilterBar } from "@/components/filters/FilterBar";
import { FilterPanel } from "@/components/filters/FilterPanel";
import { LoadingView } from "@/components/LoadingView";
import { type AgeBounds } from "@/lib/ages";
import { useProfileSearchFilters } from "@/lib/useProfileSearchFilters";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { useStartRegion } from "../hooks/useStartRegion";
import { DEFAULT_REGION } from "../region";
import { ActivitiesMap } from "./ActivitiesMap";

type MapTabProps = {
  // Ages of the profile the customer is exploring for: they become the age
  // filter each time they change, like in the search of the home
  profileAges?: AgeBounds | null;
  onOpen: (id: string) => void;
};

// The map tab of customers: the filters of the search above the map. They are
// its own, separate from the ones of the home. It waits for the location of
// the phone so the map opens around the family instead of jumping there.
export function MapTab({ profileAges = null, onOpen }: Readonly<MapTabProps>) {
  const styles = useThemedStyles(createStyles);
  const { data, isPending } = useStartRegion();
  const [filters, setFilters] = useProfileSearchFilters(profileAges);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  if (isPending) {
    return <LoadingView />;
  }
  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <FilterBar
          filters={filters}
          onChange={setFilters}
          onOpenPanel={() => setIsPanelOpen(true)}
        />
      </View>
      <ActivitiesMap
        initialRegion={data?.region ?? DEFAULT_REGION}
        showsUserLocation={data?.located ?? false}
        filters={filters}
        onOpen={onOpen}
      />
      {/* Mounted only while open, so it starts from the applied filters */}
      {isPanelOpen ? (
        <FilterPanel
          filters={filters}
          onApply={(applied) => {
            setFilters(applied);
            setIsPanelOpen(false);
          }}
          onClose={() => setIsPanelOpen(false)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    // The bar has a bottom margin for the lists; here it sits on the map
    filters: { paddingTop: 8 },
  });
