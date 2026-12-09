import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { photoUrl } from "../api/photoStorage";

type PhotoCarouselProps = {
  // Paths in the bucket marketplace-photos
  photos: string[];
};

// The photos of an item, one square page each, with "2 / 4" over them
export function PhotoCarousel({ photos }: Readonly<PhotoCarouselProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [current, setCurrent] = useState(0);

  // Only when a swipe stops: onScroll would re-render on every frame
  function showPageAt(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setCurrent(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={showPageAt}
        accessibilityLabel={t("itemPhotos")}
      >
        {photos.map((path, index) => (
          <Image
            key={path}
            source={{ uri: photoUrl(path) }}
            style={[styles.photo, { width, height: width }]}
            contentFit="cover"
            accessibilityLabel={t("photoNumber", { number: index + 1 })}
          />
        ))}
      </ScrollView>
      {photos.length > 1 ? (
        <Text
          style={styles.counter}
        >{`${current + 1} / ${photos.length}`}</Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    photo: { backgroundColor: colors.surfaceMuted },
    counter: {
      position: "absolute",
      top: 12,
      right: 12,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: colors.text,
      color: colors.white,
      fontWeight: "700",
    },
  });
