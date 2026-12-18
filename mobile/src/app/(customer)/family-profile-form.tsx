import { useTranslation } from "react-i18next";

import { useLocalSearchParams, useRouter } from "expo-router";

import { ActivityIndicator, Text, View } from "react-native";

import { FamilyProfileForm } from "@/features/family-profiles/components/FamilyProfileForm";

import {
  useCreateFamilyProfile,
  useFamilyProfile,
  useUpdateFamilyProfile,
} from "@/features/family-profiles/hooks/useFamilyProfiles";

import { useFamilyUser } from "@/features/family-profiles/hooks/useFamilyUser";

import { ACTIVITY_CATEGORIES } from "@/lib/activityCategories";

import type { FamilyProfileFormValues } from "@/features/family-profiles/types";

export default function FamilyProfileFormScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const { id } = useLocalSearchParams<{
    id?: string;
  }>();

  const { userId, loading } = useFamilyUser();

  const profileQuery = useFamilyProfile(userId, id);
  const createMutation = useCreateFamilyProfile();
  const updateMutation = useUpdateFamilyProfile();

  const isEditing = Boolean(id);

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function handleSave(values: FamilyProfileFormValues) {
    try {
      if (id) {
        await updateMutation.mutateAsync({
          id,
          values,
        });
      } else {
        await createMutation.mutateAsync(values);
      }

      // Back to where the form was opened (the profiles or the
      // recommendations, which are refreshed after the save)
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/family-profiles");
      }
    } catch {
      // The mutation keeps the error for display.
    }
  }

  if (loading || (isEditing && profileQuery.isPending)) {
    return <ActivityIndicator />;
  }

  if (!userId) {
    return <Text>{t("youMustBeLoggedIn")}</Text>;
  }

  if (isEditing && profileQuery.isError) {
    return <Text>{t("couldNotLoadThisProfile")}</Text>;
  }

  const profile = profileQuery.data;

  const interests = profile
    ? ACTIVITY_CATEGORIES.filter((category) =>
        profile.interests.includes(category),
      )
    : [];

  const initialValues: FamilyProfileFormValues | undefined = profile
    ? {
        firstName: profile.first_name,
        dateOfBirth: profile.date_of_birth,
        interests: [...interests],
        role: profile.role,
        avatarHairstyle: profile.avatar_hairstyle,
        avatarHairColor: profile.avatar_hair_color,
        avatarBackground: profile.avatar_background,
        avatarSkinTone: profile.avatar_skin_tone,
        avatarShirtColor: profile.avatar_shirt_color,
      }
    : undefined;

  const error = updateMutation.error ?? createMutation.error;

  return (
    <View style={{ flex: 1 }}>
      <FamilyProfileForm
        key={id ?? "new"}
        initialValues={initialValues}
        savedPhoto={profile?.avatar_photo}
        allowPhoto={isEditing}
        onSave={handleSave}
        isSaving={isSaving}
        saveError={error ? t("familyProfileSaveFailed") : undefined}
      />
    </View>
  );
}
