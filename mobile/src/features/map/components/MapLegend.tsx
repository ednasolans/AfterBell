import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { MAP_MIX_LABEL_KEYS, MAP_MIXES } from "../types";
import { MIX_COLORS } from "../markerColors";

// What each colour of the markers means, in a corner of the map
export function MapLegend() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();

  return (
    <View style={styles.legend} accessibilityLabel={t("mapLegend")}>
      {MAP_MIXES.map((mix) => (
        <View key={mix} style={styles.row}>
          <View style={[styles.dot, { backgroundColor: MIX_COLORS[mix] }]} />
          <Text style={styles.label}>{t(MAP_MIX_LABEL_KEYS[mix])}</Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    legend: {
      position: "absolute",
      left: 8,
      // Above the attribution line
      bottom: 26,
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 6,
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      borderRadius: 10,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 6 },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 1,
      borderColor: colors.white,
    },
    label: { color: colors.text, fontSize: 11, fontWeight: "600" },
  });
