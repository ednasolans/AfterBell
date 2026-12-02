import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Marker } from "react-native-maps";

import { type Coordinates } from "@/lib/location";
import { colors } from "@/theme/colors";

// Android draws a marker with its own view as an image. With
// tracksViewChanges off from the start, the image is sometimes taken before
// the view is drawn and the marker is blank: it stays on for a moment.
// The map gives a new key when the number changes, so it is drawn again.
const TRACK_VIEW_MS = 500;

type CountMarkerProps = {
  coordinates: Coordinates;
  count: number;
  // Native callout when it is tapped (places at the same address)
  title?: string;
  onPress?: () => void;
};

// Bigger circles for more activities, like the clusters of Airbnb
export function countSize(count: number): number {
  if (count < 10) {
    return 32;
  }
  return count < 50 ? 40 : 48;
}

// A circle with the number of activities of a cluster or a place
export function CountMarker({
  coordinates,
  count,
  title,
  onPress,
}: Readonly<CountMarkerProps>) {
  const [tracksViewChanges, setTracksViewChanges] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setTracksViewChanges(false), TRACK_VIEW_MS);
    return () => clearTimeout(timer);
  }, []);

  const size = countSize(count);

  return (
    <Marker
      coordinate={coordinates}
      title={title}
      onPress={onPress}
      tracksViewChanges={tracksViewChanges}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View
        style={[
          styles.circle,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
        accessibilityLabel={`${count} activities`}
      >
        <Text style={styles.count}>{count}</Text>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.white,
  },
  count: { color: colors.white, fontSize: 14, fontWeight: "800" },
});
