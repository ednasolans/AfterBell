import { useTranslation } from "react-i18next";
import { Linking, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const HOT_ATTRIBUTION_URL = "https://www.hotosm.org/";

// The licence of the map data (OpenStreetMap) and the terms of its style
// (Humanitarian OpenStreetMap Team) require this text wherever the tiles are
// shown. The OpenStreetMap line is kept in English, as its licence writes it.
export function MapAttribution() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const sources = [
    { label: "© OpenStreetMap contributors", url: OSM_COPYRIGHT_URL },
    {
      label: t("mapStyleAttribution", { name: "HOT" }),
      url: HOT_ATTRIBUTION_URL,
    },
  ];

  return (
    <View style={styles.container}>
      {sources.map(({ label, url }) => (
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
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
