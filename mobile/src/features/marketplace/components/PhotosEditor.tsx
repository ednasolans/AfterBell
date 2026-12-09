import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { photoUrl } from "../api/photoStorage";
import { pickFromLibrary, takePhoto, type PickResult } from "../photoPicker";
import { type ItemPhoto } from "../types";
import { MAX_PHOTOS } from "../validation";

type PhotosEditorProps = {
  photos: ItemPhoto[];
  onChange: (photos: ItemPhoto[]) => void;
  error?: string;
};

function photoSource(photo: ItemPhoto): string {
  return photo.kind === "saved" ? photoUrl(photo.path) : photo.uri;
}

function photoKey(photo: ItemPhoto): string {
  return photo.kind === "saved" ? photo.path : photo.uri;
}

export function PhotosEditor({ photos, onChange, error }: PhotosEditorProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  // Why some photos were not added (UI state, not part of the form)
  const [pickMessage, setPickMessage] = useState<string | null>(null);
  const remaining = MAX_PHOTOS - photos.length;

  async function addPhotos(pick: () => Promise<PickResult>) {
    const result = await pick();
    setPickMessage(result.message);
    if (result.photos.length > 0) {
      onChange([...photos, ...result.photos].slice(0, MAX_PHOTOS));
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {t("itemPhotos")}
      </Text>
      <Text style={styles.help}>{t("photosHelp", { max: MAX_PHOTOS })}</Text>

      <ScrollView horizontal contentContainerStyle={styles.thumbnails}>
        {photos.map((photo, index) => (
          <View key={photoKey(photo)} style={styles.thumbnail}>
            <Image
              source={{ uri: photoSource(photo) }}
              style={styles.image}
              contentFit="cover"
              accessibilityLabel={t("photoNumber", { number: index + 1 })}
            />
            <Pressable
              onPress={() => onChange(photos.filter((_, i) => i !== index))}
              accessibilityRole="button"
              accessibilityLabel={t("removePhotoNumber", { number: index + 1 })}
              hitSlop={8}
              style={styles.remove}
            >
              <Ionicons name="close-circle" size={24} color={colors.danger} />
            </Pressable>
          </View>
        ))}
      </ScrollView>

      <View style={styles.buttons}>
        <LoadingButton
          label={t("choosePhotos")}
          variant="outline"
          disabled={remaining === 0}
          onPress={() => addPhotos(() => pickFromLibrary(remaining))}
          style={styles.button}
        />
        <LoadingButton
          label={t("takePhoto")}
          variant="outline"
          disabled={remaining === 0}
          onPress={() => addPhotos(takePhoto)}
          style={styles.button}
        />
      </View>

      {pickMessage ? <Text style={styles.error}>{pickMessage}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { marginBottom: 16 },
    title: { color: colors.text, fontSize: 19, fontWeight: "800" },
    help: { color: colors.textMuted, marginTop: 2, marginBottom: 10 },
    thumbnails: { gap: 10, paddingTop: 8, paddingRight: 8 },
    thumbnail: { width: 88, height: 88 },
    image: {
      width: 88,
      height: 88,
      borderRadius: 12,
      backgroundColor: colors.surfaceMuted,
    },
    remove: { position: "absolute", top: -8, right: -8 },
    buttons: { flexDirection: "row", gap: 10, marginTop: 12 },
    button: { flex: 1 },
    error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  });
