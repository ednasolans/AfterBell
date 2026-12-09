import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { PhotoCarousel } from "@/components/PhotoCarousel";
import { colors } from "@/theme/colors";

import { REVIEW_PHOTOS_BUCKET } from "../types";

type ReviewPhotosViewerProps = {
  photoPaths: string[];
  // The photo shown first (the thumbnail that was tapped)
  initialIndex: number;
  visible: boolean;
  onClose: () => void;
};

// The photos of a review at full size, over the screen
export function ReviewPhotosViewer({
  photoPaths,
  initialIndex,
  visible,
  onClose,
}: Readonly<ReviewPhotosViewerProps>) {
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      transparent={false}
    >
      <View style={styles.container}>
        <PhotoCarousel
          photos={photoPaths}
          bucket={REVIEW_PHOTOS_BUCKET}
          initialIndex={initialIndex}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("closePhotos")}
          onPress={onClose}
          hitSlop={12}
          style={styles.close}
        >
          <Ionicons name="close" size={28} color={colors.white} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: colors.text,
  },
  close: { position: "absolute", top: 48, left: 16 },
});
