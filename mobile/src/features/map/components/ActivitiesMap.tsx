import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker, UrlTile } from "react-native-maps";

import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { colors } from "@/theme/colors";

import { useActivitiesInArea } from "../hooks/useActivitiesInArea";
import { type MapRegion, regionToBounds } from "../region";
import { MapAttribution } from "./MapAttribution";

// CARTO Voyager: OpenStreetMap data with a cleaner style than the standard
// OSM one. The @2x tiles are 512 px, so they look sharp on phone screens.
export const MAP_TILE_URL =
  "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png";
const MAP_TILE_SIZE = 512;
const MAP_MAX_ZOOM = 19;
// Wait until the customer stops moving the map before loading its markers
const AREA_DEBOUNCE_MS = 300;

type ActivitiesMapProps = {
  initialRegion: MapRegion;
  // Shows the blue dot of the phone, only when the permission was given
  showsUserLocation?: boolean;
};

// The map (OpenStreetMap data, CARTO style) with a marker for every activity and event of the
// visible area. Tapping a marker shows its title.
export function ActivitiesMap({
  initialRegion,
  showsUserLocation = false,
}: Readonly<ActivitiesMapProps>) {
  const [bounds, setBounds] = useState(() => regionToBounds(initialRegion));
  const debouncedBounds = useDebouncedValue(bounds, AREA_DEBOUNCE_MS);
  const { data, error, isFetching, refetch } =
    useActivitiesInArea(debouncedBounds);

  const activities = data?.activities ?? [];
  const hiddenCount = (data?.totalCount ?? 0) - activities.length;

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={initialRegion}
        // Only the Voyager tiles: Android hides the Google base map
        // with "none", iOS replaces the Apple one with shouldReplaceMapContent
        mapType={Platform.OS === "android" ? "none" : "standard"}
        maxZoomLevel={MAP_MAX_ZOOM}
        showsUserLocation={showsUserLocation}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChangeComplete={(region) => setBounds(regionToBounds(region))}
      >
        <UrlTile
          urlTemplate={MAP_TILE_URL}
          maximumZ={MAP_MAX_ZOOM}
          tileSize={MAP_TILE_SIZE}
          shouldReplaceMapContent
        />
        {activities.map((activity) => (
          <Marker
            key={activity.id}
            identifier={activity.id}
            coordinate={activity.coordinates}
            title={activity.title}
            pinColor={colors.primary}
            tracksViewChanges={false}
          />
        ))}
      </MapView>

      <View style={styles.top} pointerEvents="box-none">
        {error ? (
          <Pressable
            onPress={() => void refetch()}
            accessibilityRole="button"
            style={[styles.banner, styles.errorBanner]}
          >
            <Text style={styles.errorText}>{error.message} Tap to retry.</Text>
          </Pressable>
        ) : null}
        {!error && hiddenCount > 0 ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              Zoom in to see all the activities
            </Text>
          </View>
        ) : null}
      </View>

      {isFetching ? (
        <ActivityIndicator
          style={styles.loading}
          color={colors.primaryDark}
          accessibilityLabel="Loading activities"
        />
      ) : null}

      <MapAttribution />
    </View>
  );
}

const styles = StyleSheet.create({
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
