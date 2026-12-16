import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";

import { FamilyLocationCard } from "@/features/family-profiles/components/FamilyLocationCard";
import { FamilyProfilesList } from "@/features/family-profiles/components/FamilyProfilesList";
import { InviteToFamilyCard } from "@/features/family-profiles/components/InviteToFamilyCard";
import { useFamilyUser } from "@/features/family-profiles/hooks/useFamilyUser";
import { useDeleteFamilyProfile } from "@/features/family-profiles/hooks/useFamilyProfiles";

export default function FamilyProfilesScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const { userId, loading } = useFamilyUser();
  const deleteMutation = useDeleteFamilyProfile();

  if (loading) {
    return <ActivityIndicator />;
  }

  if (!userId) {
    return (
      <View>
        <Text>{t("youMustBeLoggedIn")}</Text>
      </View>
    );
  }

  return (
    <FamilyProfilesList
      userId={userId}
      onCreate={() => router.push("/family-profile-form")}
      onEdit={(id) =>
        router.push({
          pathname: "/family-profile-form",
          params: { id },
        })
      }
      onDelete={async (id) => {
        await deleteMutation.mutateAsync(id);
      }}
      isDeleting={deleteMutation.isPending}
      header={
        <>
          <FamilyLocationCard />
          <InviteToFamilyCard />
        </>
      }
    />
  );
}
