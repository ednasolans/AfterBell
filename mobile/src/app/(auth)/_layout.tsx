import { useTranslation } from "react-i18next";
import { Stack } from "expo-router";

import { useStackHeaderOptions } from "@/theme/header";

export default function GroupLayout() {
  const { t } = useTranslation();
  const headerOptions = useStackHeaderOptions();
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="login" options={{ title: t("logIn") }} />
      <Stack.Screen name="sign-up" options={{ title: t("signUp") }} />
    </Stack>
  );
}
