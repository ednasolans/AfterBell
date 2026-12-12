import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";

import { REVIEW_RATING_MAX } from "../validation";

const STARS = Array.from(
  { length: REVIEW_RATING_MAX },
  (_, index) => index + 1,
);

type StarRatingProps = {
  value: number | null;
  // Without it the stars are only shown, not chosen
  onChange?: (rating: number) => void;
  label?: string;
  error?: string;
};

export function StarRating({
  value,
  onChange,
  label,
  error,
}: Readonly<StarRatingProps>) {
  const { t } = useTranslation();

  function star(rating: number, size: number) {
    const isFilled = rating <= (value ?? 0);
    return (
      <Ionicons
        name={isFilled ? "star" : "star-outline"}
        size={size}
        color={colors.accent}
      />
    );
  }

  if (!onChange) {
    return (
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("ratingOutOfFive", { rating: value ?? 0 })}
        style={styles.stars}
      >
        {STARS.map((rating) => (
          <View key={rating}>{star(rating, 20)}</View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View accessibilityRole="radiogroup" style={styles.stars}>
        {STARS.map((rating) => (
          <Pressable
            key={rating}
            accessibilityRole="radio"
            accessibilityLabel={t("ratingOutOfFive", { rating })}
            accessibilityState={{ checked: value === rating }}
            hitSlop={6}
            onPress={() => onChange(rating)}
          >
            {star(rating, 36)}
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 6,
  },
  stars: { flexDirection: "row", gap: 6 },
  error: { color: colors.danger, fontSize: 12, marginTop: 4 },
});
