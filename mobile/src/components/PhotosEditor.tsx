import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { colors } from "@/theme/colors";

import { pickFromLibrary, takePhoto, type PickResult } from "@/lib/photoPicker";
import { photoUrl } from "@/lib/photoStorage";
import { type ItemPhoto } from "@/lib/photos";

type PhotosEditorProps = {
  photos: ItemPhoto[];
  onChange: (photos: ItemPhoto[]) => void;
  title: string;
  help: string;
  max: number;
  // Bucket of the saved photos, to show them
  bucket: string;
  error?: string;
};

function photoSource(photo: ItemPhoto, bucket: string): string {
  return photo.kind === "saved" ? photoUrl(bucket, photo.path) : photo.uri;
}

function photoKey(photo: ItemPhoto): string {
  return photo.kind === "saved" ? photo.path : photo.uri;
}

export function PhotosEditor({
  photos,
  onChange,
  title,
  help,
  max,
  bucket,
  error,
}: Readonly<PhotosEditorProps>) {
  const { t } = useTranslation();
  // Why some photos were not added (UI state, not part of the form)
  const [pickMessage, setPickMessage] = useState<string | null>(null);
  const remaining = max - photos.length;

  async function addPhotos(pick: () => Promise<PickResult>) {
    const result = await pick();
    setPickMessage(result.message);
    if (result.photos.length > 0) {
      onChange([...photos, ...result.photos].slice(0, max));
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.help}>{help}</Text>

      <ScrollView horizontal contentContainerStyle={styles.thumbnails}>
        {photos.map((photo, index) => (
          <View key={photoKey(photo)} style={styles.thumbnail}>
            <Image
              source={{ uri: photoSource(photo, bucket) }}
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

const styles = StyleSheet.create({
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
