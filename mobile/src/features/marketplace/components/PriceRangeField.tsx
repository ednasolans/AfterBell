import { Slider } from "@miblanchard/react-native-slider";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import { formatAmount } from "@/lib/price";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { nudgePriceRange, priceRangeToFilters } from "../filters";

type PriceRange = { priceMin: number | null; priceMax: number | null };

type PriceRangeFieldProps = {
  // The highest price of the published items, in whole euros (> 0)
  top: number;
  priceMin: number | null;
  priceMax: number | null;
  onChange: (range: PriceRange) => void;
};

type ThumbProps = {
  index: 0 | 1;
  low: number;
  high: number;
  top: number;
  onChange: (range: PriceRange) => void;
};

// One thumb of the slider. Screen readers cannot drag it: they move it one
// euro at a time with the increment and decrement actions.
function Thumb({ index, low, high, top, onChange }: Readonly<ThumbProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const value = index === 0 ? low : high;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={index === 0 ? t("minimumPrice") : t("maximumPrice")}
      accessibilityValue={{ min: 0, max: top, now: value, text: `${value} €` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => {
        const delta = event.nativeEvent.actionName === "increment" ? 1 : -1;
        const [newLow, newHigh] = nudgePriceRange(
          [low, high],
          index,
          delta,
          top,
        );
        onChange(priceRangeToFilters(newLow, newHigh, top));
      }}
      style={styles.thumb}
    />
  );
}

// A slider with two thumbs for the lowest and the highest price. A thumb at
// its end means no limit.
export function PriceRangeField({
  top,
  priceMin,
  priceMax,
  onChange,
}: Readonly<PriceRangeFieldProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const low = priceMin ?? 0;
  // The top can go down when items are sold: a limit above it is not shown
  const high = Math.min(priceMax ?? top, top);

  return (
    <View>
      <Text style={styles.title} accessibilityRole="header">
        {t("price")}
      </Text>
      <Text style={styles.range}>
        {`${formatAmount(low)} € – ${formatAmount(high)} €`}
      </Text>
      <View style={styles.slider}>
        <Slider
          value={[low, high]}
          minimumValue={0}
          maximumValue={top}
          step={1}
          onValueChange={(values) =>
            onChange(priceRangeToFilters(values[0], values[1], top))
          }
          minimumTrackTintColor={colors.primary}
          maximumTrackTintColor={colors.border}
          renderThumbComponent={(index) => (
            <Thumb
              index={index === 0 ? 0 : 1}
              low={low}
              high={high}
              top={top}
              onChange={onChange}
            />
          )}
        />
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    title: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
      marginBottom: 4,
    },
    range: { color: colors.primaryDark, fontWeight: "700" },
    // Room for the thumbs at both ends
    slider: { paddingHorizontal: 12 },
    thumb: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.primary,
      borderWidth: 2,
      borderColor: colors.white,
    },
  });
