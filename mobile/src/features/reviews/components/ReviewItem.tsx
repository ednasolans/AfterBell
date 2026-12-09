import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { formatDate } from "@/lib/dates";
import { photoUrl } from "@/lib/photoStorage";
import { colors } from "@/theme/colors";

import { REVIEW_PHOTOS_BUCKET, type ActivityReview } from "../types";
import { ReviewPhotosViewer } from "./ReviewPhotosViewer";
import { StarRating } from "./StarRating";

type ReviewItemProps = {
  review: ActivityReview;
};

// One review of the list of an activity. It does not show who wrote it.
export function ReviewItem({ review }: Readonly<ReviewItemProps>) {
  const { t } = useTranslation();
  // The photo opened in the viewer; null when it is closed
  const [openPhoto, setOpenPhoto] = useState<number | null>(null);

  const date = formatDate(review.createdAt.slice(0, 10));
  const wasEdited = review.updatedAt !== review.createdAt;

  return (
    <View style={styles.container}>
      <Text style={styles.author}>{t("verifiedFamily")}</Text>
      <StarRating value={review.rating} />
      <Text style={styles.date}>
        {wasEdited ? `${date} (${t("edited")})` : date}
      </Text>
      {review.body ? <Text style={styles.body}>{review.body}</Text> : null}
      {review.photoPaths.length > 0 ? (
        <View style={styles.photos}>
          {review.photoPaths.map((path, index) => (
            <Pressable
              key={path}
              accessibilityRole="button"
              accessibilityLabel={t("openPhotoNumber", { number: index + 1 })}
              onPress={() => setOpenPhoto(index)}
            >
              <Image
                source={{ uri: photoUrl(REVIEW_PHOTOS_BUCKET, path) }}
                style={styles.thumbnail}
                contentFit="cover"
              />
            </Pressable>
          ))}
        </View>
      ) : null}
      <ReviewPhotosViewer
        photoPaths={review.photoPaths}
        initialIndex={openPhoto ?? 0}
        visible={openPhoto !== null}
        onClose={() => setOpenPhoto(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
  },
  author: { fontWeight: "800", color: colors.text },
  date: { color: colors.textMuted, fontSize: 12 },
  body: { color: colors.text, lineHeight: 21 },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  thumbnail: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
  },
});
