import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import LoadingButton from "@/components/LoadingButton";
import { TextField } from "@/components/TextField";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

import {
  useFamilyCity,
  useSaveFamilyLocation,
} from "../hooks/useFamilyLocation";
import { useFamilyLocationForm } from "../hooks/useFamilyLocationForm";
import { toLocationErrorMessage } from "../locationErrors";

type FamilyLocationCardProps = {
  // Opens the editor at once (e.g. when the customer comes to set the town)
  initiallyEditing?: boolean;
  // After the town is saved, not after a cancel
  onSaved?: () => void;
};

// Where the family lives, to show activities near them. It handles its own
// loading and error states, so a failure never blocks the family profiles.
export function FamilyLocationCard({
  initiallyEditing = false,
  onSaved,
}: Readonly<FamilyLocationCardProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const city = useFamilyCity();
  const [isEditing, setIsEditing] = useState(initiallyEditing);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons
          name="location-outline"
          size={20}
          color={colors.primaryDark}
        />
        <Text style={styles.title} accessibilityRole="header">
          {t("yourLocation")}
        </Text>
      </View>

      {isEditing && !city.isPending ? (
        <FamilyLocationEditor
          initialCity={city.data ?? null}
          onSaved={() => {
            setIsEditing(false);
            onSaved?.();
          }}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        <CitySummary query={city} onEdit={() => setIsEditing(true)} />
      )}
    </View>
  );
}

type CitySummaryProps = {
  query: ReturnType<typeof useFamilyCity>;
  onEdit: () => void;
};

function CitySummary({ query, onEdit }: Readonly<CitySummaryProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  if (query.isPending) {
    return <ActivityIndicator color={colors.primaryDark} />;
  }
  if (query.isError) {
    return (
      <View style={styles.row}>
        <Text style={styles.error}>{t("yourTownCouldNotBeLoaded")}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => query.refetch()}
          hitSlop={8}
        >
          <Text style={styles.link}>{t("tryAgain")}</Text>
        </Pressable>
      </View>
    );
  }

  const city = query.data;
  return (
    <>
      <Text style={city ? styles.city : styles.text}>
        {city ?? t("addYourTownToSeeActivitiesNear")}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={city ? t("changeYourTown") : t("addYourTown")}
        onPress={onEdit}
        hitSlop={8}
      >
        <Text style={styles.link}>{city ? t("change") : t("addYourTown")}</Text>
      </Pressable>
    </>
  );
}

type FamilyLocationEditorProps = {
  initialCity: string | null;
  onSaved: () => void;
  onCancel: () => void;
};

function FamilyLocationEditor({
  initialCity,
  onSaved,
  onCancel,
}: Readonly<FamilyLocationEditorProps>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const save = useSaveFamilyLocation();
  const form = useFamilyLocationForm({
    initialCity,
    onSave: save.mutateAsync,
  });
  const isBusy = form.isLocating || form.isFinding || save.isPending;
  const error =
    (form.locationError ? t(form.locationError) : null) ??
    toLocationErrorMessage(save.error);

  async function handleSave() {
    if (await form.submit()) {
      onSaved();
    }
  }

  return (
    <View style={styles.editor}>
      <TextField
        label={t("cityOrTown")}
        value={form.city}
        onChangeText={form.setCity}
        error={form.cityError ?? undefined}
        autoCapitalize="words"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isBusy, busy: form.isLocating }}
        disabled={isBusy}
        onPress={() => void form.locate()}
        style={styles.locate}
      >
        {form.isLocating ? (
          <ActivityIndicator color={colors.primaryDark} />
        ) : (
          <Ionicons
            name="navigate-outline"
            size={16}
            color={colors.primaryDark}
          />
        )}
        <Text style={styles.link}>{t("useMyCurrentLocation")}</Text>
      </Pressable>
      <Text style={styles.hint}>{t("weOnlyKeepYourTownAndAn")}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          disabled={isBusy}
          style={styles.cancel}
        >
          <Text style={styles.link}>{t("cancel")}</Text>
        </Pressable>
        <LoadingButton
          label={t("save")}
          onPress={() => void handleSave()}
          loading={form.isFinding || save.isPending}
          disabled={form.isLocating}
          style={styles.save}
        />
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      padding: 16,
      gap: 8,
      marginBottom: 16,
    },
    header: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { color: colors.text, fontSize: 17, fontWeight: "800" },
    city: { color: colors.text, fontSize: 16, fontWeight: "700" },
    text: { color: colors.textMuted },
    link: { color: colors.primaryDark, fontWeight: "700" },
    row: { flexDirection: "row", gap: 12, alignItems: "center" },
    error: { color: colors.danger },
    editor: { gap: 8 },
    locate: { flexDirection: "row", alignItems: "center", gap: 6 },
    hint: { color: colors.textMuted, fontSize: 12 },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: 16,
    },
    cancel: { paddingVertical: 8 },
    save: { minWidth: 120 },
  });
