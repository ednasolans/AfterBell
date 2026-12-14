import { useTranslation } from "react-i18next";
import { Stack } from "expo-router";

import AreaGuard from "@/features/auth/AreaGuard";
import { useStackHeaderOptions } from "@/theme/header";

export default function GroupLayout() {
  const { t } = useTranslation();
  const headerOptions = useStackHeaderOptions();
  return (
    <AreaGuard area="provider">
      <Stack screenOptions={headerOptions}>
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
    </AreaGuard>
  );
}
