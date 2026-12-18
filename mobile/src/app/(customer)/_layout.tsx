import { useTranslation } from "react-i18next";
import { Stack } from "expo-router";
import { type ReactNode } from "react";
import { Platform } from "react-native";

import AreaGuard from "@/features/auth/AreaGuard";
import { FavouritesProfileProvider } from "@/features/catalog/favouritesProfile";
import { useStackHeaderOptions } from "@/theme/header";

import {
  ActiveProfileProvider,
  useActiveProfile,
} from "../../features/family-profiles/context/ActiveProfileProvider";
import { ActiveProfileSelector } from "../../features/family-profiles/components/ActiveProfileSelector";
import { useOpenNotifiedActivity } from "@/features/notifications/hooks/useOpenNotifiedActivity";

function CustomerHeaderRight() {
  return <ActiveProfileSelector />;
}

// Opens the activity of a tapped notification (#161), once the stack exists
function NotifiedActivityOpener() {
  useOpenNotifiedActivity();
  return null;
}

// Favourites belong to the active family profile: the catalog gets it here,
// so it does not import from family-profiles
function ActiveProfileFavourites({ children }: { children: ReactNode }) {
  const { activeProfileId } = useActiveProfile();
  return (
    <FavouritesProfileProvider profileId={activeProfileId}>
      {children}
    </FavouritesProfileProvider>
  );
}

export default function GroupLayout() {
  const { t } = useTranslation();
  const headerOptions = useStackHeaderOptions();
  return (
    <AreaGuard area="customer">
      <ActiveProfileProvider>
        <ActiveProfileFavourites>
          <Stack
            screenOptions={{
              ...headerOptions,
              headerShown: true,
              headerRight: CustomerHeaderRight,
            }}
          >
            <Stack.Screen
              name="(tabs)"
              // The tabs draw their own headers
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="conversations/[id]"
              options={{ title: t("chat"), headerRight: undefined }}
            />
            <Stack.Screen
              name="activities/[id]/index"
              options={{ title: t("activity") }}
            />
            <Stack.Screen
              name="activities/[id]/review"
              options={{ title: t("yourReview") }}
            />
            <Stack.Screen
              name="activities/[id]/reviews"
              options={{ title: t("reviews") }}
            />
            <Stack.Screen
              name="marketplace-items/new"
              options={{ title: t("sellAnItem") }}
            />
            <Stack.Screen
              name="marketplace-items/[id]/index"
              // The screen puts the title of the item once it is loaded
              options={{ title: "" }}
            />
            <Stack.Screen
              name="marketplace-items/[id]/edit"
              options={{ title: t("editItem") }}
            />
            <Stack.Screen
              name="marketplace-items/mine"
              options={{ title: t("myItems") }}
            />
            <Stack.Screen
              name="recommendations"
              options={{ title: t("recommendedForYou") }}
            />
            <Stack.Screen
              name="family-location"
              options={{ title: t("yourTown") }}
            />
            <Stack.Screen
              name="family-profiles"
              options={{ title: t("familyProfiles") }}
            />
            <Stack.Screen name="settings" options={{ title: t("settings") }} />
            <Stack.Screen
              name="family-profile-form"
              options={{ title: t("familyProfile") }}
            />
            <Stack.Screen
              name="join-family/[token]"
              options={{ title: t("joinFamily"), headerRight: undefined }}
            />
          </Stack>
          {Platform.OS !== "web" && <NotifiedActivityOpener />}

        </ActiveProfileFavourites>

      </ActiveProfileProvider>
    </AreaGuard>
  );
}
