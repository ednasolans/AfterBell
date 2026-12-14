import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { pickFromLibrary, takePhoto, type PickResult } from "@/lib/photoPicker";
import { photoUrl } from "@/lib/photoStorage";
import { type ItemPhoto, type NewPhoto, type PhotoEdit } from "@/lib/photos";

type PhotosEditorProps = {
  photos: ItemPhoto[];
  onChange: (photos: ItemPhoto[]) => void;
  title: string;
  help: string;
  max: number;
  // Bucket of the saved photos, to show them
  bucket: string;
  error?: string;
  // Optional: offers to remove the background of the new photos (#188)
  removeBackground?: (photo: NewPhoto) => Promise<PhotoEdit>;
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
  removeBackground,
}: Readonly<PhotosEditorProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  // Why some photos were not added or edited (UI state, not part of the form)
  const [pickMessage, setPickMessage] = useState<string | null>(null);
  // The original of each photo without background, to undo it
  const [originals, setOriginals] = useState<Record<string, NewPhoto>>({});
  // The photo whose background is being removed
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const remaining = max - photos.length;

  function replacePhoto(index: number, photo: ItemPhoto) {
    onChange(photos.map((current, i) => (i === index ? photo : current)));
  }

  async function handleRemoveBackground(photo: NewPhoto, index: number) {
    if (!removeBackground) {
      return;
    }
    setBusyKey(photo.uri);
    setPickMessage(null);
    try {
      const edit = await removeBackground(photo);
      if ("photo" in edit) {
        setOriginals((current) => ({ ...current, [edit.photo.uri]: photo }));
        replacePhoto(index, edit.photo);
      } else {
        setPickMessage(edit.message);
      }
    } finally {
      setBusyKey(null);
    }
  }

  function restoreOriginal(photo: NewPhoto, index: number) {
    const original = originals[photo.uri];
    setOriginals((current) => {
      const next = { ...current };
      delete next[photo.uri];
      return next;
    });
    replacePhoto(index, original);
  }

  function renderBackgroundAction(photo: ItemPhoto, index: number) {
    if (!removeBackground || photo.kind !== "new") {
      return null;
    }
    if (busyKey === photo.uri) {
      return (
        <View style={styles.busy}>
          <ActivityIndicator
            color={colors.primary}
            accessibilityLabel={t("removingBackgroundPhotoNumber", {
              number: index + 1,
            })}
          />
        </View>
      );
    }
    const isEdited = photo.uri in originals;
    return (
      <Pressable
        onPress={() =>
          isEdited
            ? restoreOriginal(photo, index)
            : handleRemoveBackground(photo, index)
        }
        disabled={busyKey !== null}
        accessibilityRole="button"
        accessibilityLabel={t(
          isEdited
            ? "restoreOriginalPhotoNumber"
            : "removeBackgroundPhotoNumber",
          { number: index + 1 },
        )}
        hitSlop={8}
        style={styles.background}
      >
        <Ionicons
          name={isEdited ? "arrow-undo" : "color-wand"}
          size={18}
          color={colors.primary}
        />
      </Pressable>
    );
  }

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
      {removeBackground ? (
        <Text style={styles.help}>{t("removeBackgroundHelp")}</Text>
      ) : null}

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
            {renderBackgroundAction(photo, index)}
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
    background: {
      position: "absolute",
      bottom: 4,
      left: 4,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.surface,
    },
    busy: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: colors.surfaceMuted,
    },
    buttons: { flexDirection: "row", gap: 10, marginTop: 12 },
    button: { flex: 1 },
    error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  });
