import { useTranslation } from "react-i18next";
import { Stack } from "expo-router";

import { STACK_HEADER_OPTIONS } from "@/theme/header";

export default function GroupLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={STACK_HEADER_OPTIONS}>
      <Stack.Screen name="login" options={{ title: t("logIn") }} />
      <Stack.Screen name="sign-up" options={{ title: t("signUp") }} />
    </Stack>
  );
}
