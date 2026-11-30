import { router } from "expo-router";

import { ProfileMenu } from "@/features/profile/components/ProfileMenu";

export default function ProfileScreen() {
  return (
    <ProfileMenu
      onOpenFamilyProfiles={() => router.push("/family-profiles")}
      onOpenFavourites={() => router.push("/favourites")}
      onOpenRequests={() => router.push("/my-requests")}
    />
  );
}
