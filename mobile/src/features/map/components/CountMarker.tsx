import { useTranslation } from "react-i18next";
import { StyleSheet, Text } from "react-native";

import { type Coordinates } from "@/lib/location";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { MAP_MIX_LABEL_KEYS, type MapMix } from "../types";
import { CircleMarker } from "./CircleMarker";

type CountMarkerProps = {
  coordinates: Coordinates;
  count: number;
  mix: MapMix;
  onPress?: () => void;
};

// Bigger circles for more activities, like the clusters of Airbnb
export function countSize(count: number): number {
  if (count < 10) {
    return 32;
  }
  return count < 50 ? 40 : 48;
}

// A circle with the number of activities of a cluster or a place, in the
// colour of what it has inside
export function CountMarker({
  coordinates,
  count,
  mix,
  onPress,
}: Readonly<CountMarkerProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  return (
    <CircleMarker
      coordinates={coordinates}
      mix={mix}
      size={countSize(count)}
      accessibilityLabel={t("mapCountMarker", {
        count,
        mix: t(MAP_MIX_LABEL_KEYS[mix]).toLowerCase(),
      })}
      onPress={onPress}
    >
      <Text style={styles.count}>{count}</Text>
    </CircleMarker>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    count: { color: colors.white, fontSize: 14, fontWeight: "800" },
  });
