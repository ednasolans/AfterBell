import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { formatPlaces, isFullActivity } from "../enrolmentRules";
import { useActivityPlaces } from "../hooks/useActivityPlaces";

type ActivityPlacesCounterProps = {
  activityId: string;
  // Opens the requests of this activity
  onPress: () => void;
};

// "Places: 8 / 12" in a card of "My activities". It is a nice-to-have: while
// the places load, or if they fail, the card is shown without it.
export function ActivityPlacesCounter({
  activityId,
  onPress,
}: Readonly<ActivityPlacesCounterProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const places = useActivityPlaces();
  const item = places.data?.find((place) => place.activityId === activityId);
  if (!item) {
    return null;
  }

  const full = isFullActivity(item);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(
        full ? "placesFullOpenRequests" : "placesOpenRequests",
        { places: formatPlaces(item) },
      )}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      hitSlop={6}
    >
      <Ionicons name="people-outline" size={16} color={colors.primaryDark} />
      <Text style={styles.text}>
        {t("placesPlaces", { places: formatPlaces(item) })}
      </Text>
      {full ? (
        <View style={styles.full}>
          <Text style={styles.fullText}>{t("full")}</Text>
        </View>
      ) : null}
      <Text style={styles.link}>{t("requests")}</Text>
      <Ionicons name="chevron-forward" size={14} color={colors.primaryDark} />
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 4,
      paddingVertical: 6,
    },
    pressed: { opacity: 0.6 },
    text: { color: colors.text, fontWeight: "700" },
    full: {
      backgroundColor: colors.danger,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    fullText: { color: colors.white, fontSize: 11, fontWeight: "800" },
    link: {
      marginLeft: "auto",
      color: colors.primaryDark,
      fontWeight: "700",
    },
  });
