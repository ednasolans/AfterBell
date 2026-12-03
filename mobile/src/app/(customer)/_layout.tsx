import { Stack } from "expo-router";
import { type ReactNode } from "react";

import AreaGuard from "@/features/auth/AreaGuard";
import { FavouritesProfileProvider } from "@/features/catalog/favouritesProfile";
import { STACK_HEADER_OPTIONS } from "@/theme/header";

import {
  ActiveProfileProvider,
  useActiveProfile,
} from "../../features/family-profiles/context/ActiveProfileProvider";
import { ActiveProfileSelector } from "../../features/family-profiles/components/ActiveProfileSelector";

function CustomerHeaderRight() {
  return <ActiveProfileSelector />;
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
  return (
    <AreaGuard area="customer">
      <ActiveProfileProvider>
        <ActiveProfileFavourites>
          <Stack
            screenOptions={{
              ...STACK_HEADER_OPTIONS,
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
              name="activities/[id]"
              options={{ title: "Activity" }}
            />
            <Stack.Screen
              name="marketplace-items/new"
              options={{ title: "Sell an item" }}
            />
            <Stack.Screen
              name="marketplace-items/[id]/edit"
              options={{ title: "Edit item" }}
            />
            <Stack.Screen
              name="marketplace-items/mine"
              options={{ title: "My items" }}
            />
            <Stack.Screen
              name="my-requests"
              options={{ title: "My requests" }}
            />
            <Stack.Screen name="favourites" options={{ title: "Favourites" }} />
            <Stack.Screen
              name="recommendations"
              options={{ title: "Recommended for you" }}
            />
            <Stack.Screen
              name="family-location"
              options={{ title: "Your town" }}
            />
            <Stack.Screen
              name="family-profiles"
              options={{ title: "Family profiles" }}
            />
            <Stack.Screen
              name="family-profile-form"
              options={{ title: "Family profile" }}
            />
          </Stack>
        </ActiveProfileFavourites>
      </ActiveProfileProvider>
    </AreaGuard>
  );
}
