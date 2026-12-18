import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { type ReactNode } from "react";

import { useFamilyProfiles } from "../hooks/useFamilyProfiles";
import { ROLE_HAIRSTYLES } from "../avatars";
import { FAMILY_ROLE_LABELS } from "../types";
import { FamilyAvatar } from "./FamilyAvatar";
import { profileAgeLabel } from "../profileAge";
import { type ThemeColors } from "@/theme/palettes";
import { useTheme } from "@/theme/ThemeProvider";
import { useThemedStyles } from "@/theme/useThemedStyles";

type Props = Readonly<{
  userId: string;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  isDeleting?: boolean;
  // Shown under the title, e.g. where the family lives
  header?: ReactNode;
}>;

export function FamilyProfilesList({
  userId,
  onCreate,
  onEdit,
  onDelete,
  isDeleting = false,
  header,
}: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const {
    data: profiles,
    isPending,
    isError,
    refetch,
  } = useFamilyProfiles(userId);
  // The age is calculated from the date of birth each time it is shown
  const today = new Date();

  function confirmDelete(id: string, firstName: string) {
    Alert.alert(
      t("deleteProfile"),
      t("areYouSureYouWantToDelete", { name: firstName }),
      [
        {
          text: t("cancel"),
          style: "cancel",
        },
        {
          text: t("delete"),
          style: "destructive",
          onPress: () => {
            void onDelete(id).catch(() => {
              Alert.alert(t("deleteFailed"), t("couldNotDeleteProfile"));
            });
          },
        },
      ],
    );
  }

  if (isPending) {
    return (
      <View style={styles.container}>
        <ActivityIndicator accessibilityLabel={t("loadingProfiles")} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.container}>
        <Text>{t("couldNotLoadFamilyProfiles")}</Text>

        <Pressable accessibilityRole="button" onPress={() => void refetch()}>
          <Text style={styles.link}>{t("tryAgain")}</Text>
        </Pressable>
      </View>
    );
  }

  // The API sorts by created_at and id.
  // The oldest profile is the protected main profile.
  const mainProfileId = profiles?.[0]?.id;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.eyebrow}>{t("yourFamily")}</Text>
      <Text style={styles.title}>{t("familyProfiles")}</Text>
      <Text style={styles.subtitle}>
        {t("addProfilesToDiscoverActivitiesThatFit")}
      </Text>

      {header}

      {profiles?.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="people-outline"
              size={34}
              color={colors.primaryDark}
            />
          </View>
          <Text style={styles.emptyTitle}>{t("buildYourFamily")}</Text>
          <Text style={styles.emptyText}>{t("youDonTHaveAnyProfilesYet")}</Text>

          <Pressable
            accessibilityRole="button"
            onPress={onCreate}
            style={styles.button}
          >
            <Text style={styles.buttonText}>{t("createYourFirstProfile")}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {profiles?.map((profile) => {
            const isMain = profile.id === mainProfileId;

            return (
              <View key={profile.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <FamilyAvatar
                    hairstyle={profile.avatar_hairstyle ?? ROLE_HAIRSTYLES[profile.role]}
                    hairColor={profile.avatar_hair_color}
                    background={profile.avatar_background}
                    skinTone={profile.avatar_skin_tone}
                    shirtColor={profile.avatar_shirt_color}
                    photo={profile.avatar_photo}
                    size={50}
                  />
                  <View style={styles.nameBlock}>
                    <Text style={styles.name}>{profile.first_name}</Text>
                    <Text style={styles.age}>{t(FAMILY_ROLE_LABELS[profile.role])}</Text>
                    {isMain ? (
                      <Text style={styles.mainLabel}>{t("mainProfile")}</Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textMuted}
                  />
                </View>

                <View style={styles.ageRow}>
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={colors.primaryDark}
                  />
                  <Text style={styles.age}>
                    {profileAgeLabel(profile, today)}
                  </Text>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("editTitle", {
                      title: profile.first_name,
                    })}
                    onPress={() => onEdit(profile.id)}
                    style={styles.editButton}
                  >
                    <Ionicons
                      name="create-outline"
                      size={16}
                      color={colors.primaryDark}
                    />
                    <Text style={styles.link}>{t("editProfile")}</Text>
                  </Pressable>

                  {!isMain ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("deleteTitle", {
                        title: profile.first_name,
                      })}
                      disabled={isDeleting}
                      onPress={() =>
                        confirmDelete(profile.id, profile.first_name)
                      }
                    >
                      <Text style={styles.deleteText}>{t("delete")}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}

          <Pressable
            accessibilityRole="button"
            onPress={onCreate}
            style={styles.button}
          >
            <Text style={styles.buttonText}>{t("addAnotherProfile")}</Text>
          </Pressable>

          {isDeleting ? (
            <ActivityIndicator accessibilityLabel={t("deletingProfile")} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      padding: 20,
      gap: 10,
      backgroundColor: colors.background,
    },
    title: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    eyebrow: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
    },
    subtitle: { color: colors.textMuted, lineHeight: 21, marginBottom: 10 },
    empty: {
      gap: 16,
      paddingVertical: 24,
      alignItems: "center",
    },
    emptyIcon: {
      width: 72,
      height: 72,
      borderRadius: 24,
      backgroundColor: colors.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
    emptyText: { color: colors.textMuted },
    card: {
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: 20,
      gap: 10,
      marginBottom: 4,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
    nameBlock: { flex: 1, gap: 3 },
    name: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },
    mainLabel: {
      color: colors.primaryDark,
      fontWeight: "700",
      fontSize: 12,
    },
    ageRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingTop: 4,
    },
    age: { color: colors.textMuted },
    actions: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 3,
    },
    editButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: colors.primarySoft,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    link: { color: colors.primaryDark, fontWeight: "700" },
    deleteText: { color: colors.danger, fontWeight: "700", padding: 8 },
    button: {
      backgroundColor: colors.primary,
      padding: 15,
      borderRadius: 14,
      alignItems: "center",
    },
    buttonText: {
      color: colors.white,
      fontWeight: "700",
    },
  });
