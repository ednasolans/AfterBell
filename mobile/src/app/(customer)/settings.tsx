import { LanguageSelector } from "@/features/language/components/LanguageSelector";
import { NotificationConsentCard } from "@/features/notifications/components/NotificationConsentCard";
import { router } from "expo-router";

import { SettingsMenu } from "@/features/profile/components/SettingsMenu";
import { ThemeSelector } from "@/features/profile/components/ThemeSelector";

export default function SettingsScreen() {
  return (
    <SettingsMenu
      settings={
        <>
          <LanguageSelector />
          <ThemeSelector />
          <NotificationConsentCard />
        </>
      }
      onOpenFamilyProfiles={() => router.push("/family-profiles")}
    />
  );
}
