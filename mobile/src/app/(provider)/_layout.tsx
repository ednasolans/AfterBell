import { useTranslation } from "react-i18next";
import { Stack } from "expo-router";

import { ProviderAreaBadge } from "@/components/ProviderAreaBadge";
import AreaGuard from "@/features/auth/AreaGuard";
import { useStackHeaderOptions } from "@/theme/header";
import { ProviderAreaTheme } from "@/theme/ThemeProvider";

// Inside ProviderAreaTheme, so the headers already use the provider colours
function ProviderStack() {
  const { t } = useTranslation();
  const headerOptions = useStackHeaderOptions();
  return (
    <Stack screenOptions={{ ...headerOptions, headerRight: ProviderAreaBadge }}>
      <Stack.Screen
        name="request-conversations/[id]"
        options={{ title: t("chat") }}
      />
      <Stack.Screen name="provider-home" options={{ title: t("home") }} />
      <Stack.Screen
        name="activities/index"
        options={{ title: t("myActivities") }}
      />
      <Stack.Screen
        name="activities/new"
        options={{ title: t("newActivity") }}
      />
      <Stack.Screen
        name="activities/[id]/edit"
        options={{ title: t("editActivity") }}
      />
      <Stack.Screen name="ai-profile" options={{ title: t("aiProfile") }} />
      <Stack.Screen
        name="technical-sheet"
        options={{ title: t("technicalSheet") }}
      />
      <Stack.Screen
        name="requests"
        options={{ title: t("enrolmentRequests") }}
      />
    </Stack>
  );
}

// The provider area has its own accent (violet) and says "Provider area" in
// every header, in light and dark mode (#263)
export default function GroupLayout() {
  return (
    <AreaGuard area="provider">
      <ProviderAreaTheme>
        <ProviderStack />
      </ProviderAreaTheme>
    </AreaGuard>
  );
}
