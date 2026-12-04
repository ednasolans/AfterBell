import { LanguageSelector } from "@/features/language/components/LanguageSelector";
import { router } from "expo-router";

import { ProfileMenu } from "@/features/profile/components/ProfileMenu";

export default function ProfileScreen() {
  return (
    <ProfileMenu
      settings={<LanguageSelector />}
      onOpenFamilyProfiles={() => router.push("/family-profiles")}
      onOpenFavourites={() => router.push("/favourites")}
      onOpenRequests={() => router.push("/my-requests")}
    />
  );
}
