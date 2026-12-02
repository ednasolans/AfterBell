import { Linking, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const HOT_ATTRIBUTION_URL = "https://www.hotosm.org/";

const SOURCES = [
  { label: "© OpenStreetMap contributors", url: OSM_COPYRIGHT_URL },
  { label: "Style: HOT", url: HOT_ATTRIBUTION_URL },
];

// The licence of the map data (OpenStreetMap) and the terms of its style
// (Humanitarian OpenStreetMap Team) require this text wherever the tiles are shown
export function MapAttribution() {
  return (
    <View style={styles.container}>
      {SOURCES.map(({ label, url }) => (
        <Text
          key={url}
          onPress={() => void Linking.openURL(url)}
          accessibilityRole="link"
          style={styles.text}
        >
          {label}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderTopLeftRadius: 4,
  },
  text: { color: colors.text, fontSize: 11 },
});
