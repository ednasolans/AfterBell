import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Marker } from "react-native-maps";

import { type Coordinates } from "@/lib/location";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { MIX_COLORS } from "../markerColors";
import { type MapMix } from "../types";

// Android draws a marker with its own view as an image. With
// tracksViewChanges off from the start, the image is sometimes taken before
// the view is drawn and the marker is blank: it stays on for a moment.
// The map gives a new key when what it shows changes, so it is drawn again.
const TRACK_VIEW_MS = 500;

type CircleMarkerProps = {
  coordinates: Coordinates;
  mix: MapMix;
  size: number;
  accessibilityLabel: string;
  identifier?: string;
  onPress?: () => void;
  children: ReactNode;
};

// A circle of the colour of its mix with a white border, centred on its
// position: the base of every marker of the map
export function CircleMarker({
  coordinates,
  mix,
  size,
  accessibilityLabel,
  identifier,
  onPress,
  children,
}: Readonly<CircleMarkerProps>) {
  const styles = useThemedStyles(createStyles);
  const [tracksViewChanges, setTracksViewChanges] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setTracksViewChanges(false), TRACK_VIEW_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Marker
      coordinate={coordinates}
      identifier={identifier}
      onPress={onPress}
      tracksViewChanges={tracksViewChanges}
      anchor={{ x: 0.5, y: 0.5 }}
    >
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: MIX_COLORS[mix],
          },
        ]}
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </View>
    </Marker>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    circle: {
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: colors.white,
    },
  });
