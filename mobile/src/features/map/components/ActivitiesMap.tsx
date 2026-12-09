import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import MapView, { UrlTile } from "react-native-maps";

import { NO_SEARCH_FILTERS, type SearchFilters } from "@/lib/searchFilters";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  type MapItem,
  clusterRegion,
  createClusterIndex,
  getMapItems,
} from "../clusters";
import { useActivitiesInArea } from "../hooks/useActivitiesInArea";
import { type MapRegion, regionToBounds } from "../region";
import { type MapActivity } from "../types";
import { ActivityMarker } from "./ActivityMarker";
import { CountMarker } from "./CountMarker";
import { MapAttribution } from "./MapAttribution";
import { MapLegend } from "./MapLegend";
import { MapPreview } from "./MapPreview";

// Humanitarian style (HOT) of OpenStreetMap France: OSM data with softer
// colours than the standard OSM style, and no API key. CARTO Voyager was
// nicer, but it now needs an API key and shows a watermark without one.
export const MAP_TILE_URL =
  "https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png";
const MAP_MAX_ZOOM = 19;
// Wait until the customer stops moving the map before loading its markers
const AREA_DEBOUNCE_MS = 300;
const ZOOM_ANIMATION_MS = 400;
const NO_ACTIVITIES: never[] = [];

type ActivitiesMapProps = {
  initialRegion: MapRegion;
  // Shows the blue dot of the phone, only when the permission was given
  showsUserLocation?: boolean;
  filters?: SearchFilters;
  // Opens the detail of an activity from its preview
  onOpen: (id: string) => void;
};

// The activities of the tapped marker, with the filters they were chosen with
type Selection = { activities: MapActivity[]; filters: SearchFilters };

// The map (OpenStreetMap data, humanitarian style) with the activities and events of
// the visible area. Far away, nearby ones are grouped in circles with their
// number; tapping a circle zooms in until it splits. Activities at the same
// address stay together. Tapping a marker or a place shows a preview at the
// bottom, which opens the detail.
export function ActivitiesMap({
  initialRegion,
  showsUserLocation = false,
  filters = NO_SEARCH_FILTERS,
  onOpen,
}: Readonly<ActivitiesMapProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const mapRef = useRef<MapView>(null);
  const { width } = useWindowDimensions();
  const [region, setRegion] = useState(initialRegion);
  // Memoised: a new object on every render would restart the debounce
  const bounds = useMemo(() => regionToBounds(region), [region]);
  const debouncedBounds = useDebouncedValue(bounds, AREA_DEBOUNCE_MS);
  const { data, error, isFetching, refetch } = useActivitiesInArea(
    debouncedBounds,
    filters,
  );
  const [selection, setSelection] = useState<Selection | null>(null);
  // New filters close the preview: its activities may not match them
  const selected = selection?.filters === filters ? selection.activities : null;

  function select(activities: MapActivity[]) {
    setSelection({ activities, filters });
  }

  const activities = data?.activities ?? NO_ACTIVITIES;
  const hiddenCount = (data?.totalCount ?? 0) - activities.length;
  // Built once per load; moving the map only reads it, without requests
  const index = useMemo(() => createClusterIndex(activities), [activities]);
  const items = useMemo(
    () => getMapItems(index, region, width),
    [index, region, width],
  );

  function zoomInto(cluster: {
    clusterId: number;
    coordinates: MapItem["coordinates"];
  }) {
    setSelection(null);
    mapRef.current?.animateToRegion(
      clusterRegion(index, cluster, region, width),
      ZOOM_ANIMATION_MS,
    );
  }

  function renderItem(item: MapItem) {
    switch (item.kind) {
      case "single":
        return (
          <ActivityMarker
            key={item.key}
            activity={item.activity}
            onPress={() => select([item.activity])}
          />
        );
      case "place":
        return (
          <CountMarker
            key={`${item.key}-${item.activities.length}-${item.mix}`}
            coordinates={item.coordinates}
            count={item.activities.length}
            mix={item.mix}
            onPress={() => select(item.activities)}
          />
        );
      case "cluster":
        return (
          <CountMarker
            key={`${item.key}-${item.count}-${item.mix}`}
            coordinates={item.coordinates}
            count={item.count}
            mix={item.mix}
            onPress={() => zoomInto(item)}
          />
        );
    }
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        // Only these tiles: Android hides the Google base map
        // with "none", iOS replaces the Apple one with shouldReplaceMapContent
        mapType={Platform.OS === "android" ? "none" : "standard"}
        maxZoomLevel={MAP_MAX_ZOOM}
        showsUserLocation={showsUserLocation}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChangeComplete={setRegion}
        // Tapping the map outside a marker closes the preview. iOS also calls
        // it when a marker is tapped, with the action "marker-press".
        onPress={(event) => {
          if (event.nativeEvent.action !== "marker-press") {
            setSelection(null);
          }
        }}
      >
        <UrlTile
          urlTemplate={MAP_TILE_URL}
          maximumZ={MAP_MAX_ZOOM}
          shouldReplaceMapContent
        />
        {items.map(renderItem)}
      </MapView>

      <View style={styles.top} pointerEvents="box-none">
        {error ? (
          <Pressable
            onPress={() => void refetch()}
            accessibilityRole="button"
            style={[styles.banner, styles.errorBanner]}
          >
            <Text style={styles.errorText}>
              {t("mapTapToRetry", { message: error.message })}
            </Text>
          </Pressable>
        ) : null}
        {!error && hiddenCount > 0 ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{t("mapZoomInToSeeAll")}</Text>
          </View>
        ) : null}
      </View>

      {isFetching ? (
        <ActivityIndicator
          style={styles.loading}
          color={colors.primaryDark}
          accessibilityLabel={t("loadingActivities")}
        />
      ) : null}

      <MapLegend />
      <MapAttribution />

      {selected ? (
        <MapPreview
          activities={selected}
          onOpen={onOpen}
          onClose={() => setSelection(null)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    map: StyleSheet.absoluteFill,
    top: {
      position: "absolute",
      top: 12,
      left: 16,
      right: 16,
      alignItems: "center",
    },
    banner: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bannerText: { color: colors.text, fontSize: 14, fontWeight: "600" },
    errorBanner: { borderColor: colors.danger },
    errorText: { color: colors.danger, fontSize: 14, fontWeight: "600" },
    loading: { position: "absolute", top: 16, right: 16 },
  });
