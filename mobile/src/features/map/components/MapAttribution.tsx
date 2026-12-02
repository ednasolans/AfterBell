import { Linking, Pressable, StyleSheet, Text } from "react-native";

import { colors } from "@/theme/colors";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

// The OpenStreetMap licence requires this text wherever its tiles are shown
export function MapAttribution() {
  return (
    <Pressable
      onPress={() => void Linking.openURL(OSM_COPYRIGHT_URL)}
      accessibilityRole="link"
      accessibilityLabel="Map data © OpenStreetMap contributors"
      style={styles.container}
    >
      <Text style={styles.text}>© OpenStreetMap contributors</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderTopLeftRadius: 4,
  },
  text: { color: colors.text, fontSize: 11 },
});
