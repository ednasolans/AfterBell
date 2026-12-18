import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { activityPhoto } from "@/lib/activityPhoto";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

type ActivityThumbnailProps = {
  category: string;
  photoPath: string | null;
  // Grey, for an activity that is no longer available
  greyed?: boolean;
};

// A small square photo of an activity (or the image of its category), for the
// lists of enrolment requests (#259). Decorative: it has no label, and the
// title is next to it.
export function ActivityThumbnail({
  category,
  photoPath,
  greyed = false,
}: Readonly<ActivityThumbnailProps>) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.frame, greyed && styles.greyed]}>
      <Image
        testID="activity-thumbnail"
        source={activityPhoto({ category, photoPath })}
        style={styles.image}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    frame: {
      width: 64,
      height: 64,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: colors.surfaceMuted,
    },
    // Supported on iOS, Android and web since React Native 0.76
    greyed: { filter: [{ grayscale: 1 }], opacity: 0.7 },
    image: { width: "100%", height: "100%" },
  });
