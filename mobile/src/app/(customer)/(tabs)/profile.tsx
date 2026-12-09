import { LanguageSelector } from "@/features/language/components/LanguageSelector";
import { NotificationConsentCard } from "@/features/notifications/components/NotificationConsentCard";
import { router } from "expo-router";

import { ProfileMenu } from "@/features/profile/components/ProfileMenu";

export default function ProfileScreen() {
  return (
    <ProfileMenu
      settings={
        <>
          <LanguageSelector />
          <NotificationConsentCard />
        </>
      }
      onOpenFamilyProfiles={() => router.push("/family-profiles")}
      onOpenFavourites={() => router.push("/favourites")}
      onOpenRequests={() => router.push("/my-requests")}
    />
  );
}
