import { Stack } from "expo-router";

import { STACK_HEADER_OPTIONS } from "@/theme/header";

export default function GroupLayout() {
  return (
    <Stack screenOptions={STACK_HEADER_OPTIONS}>
      <Stack.Screen name="login" options={{ title: "Log in" }} />
      <Stack.Screen name="sign-up" options={{ title: "Sign up" }} />
    </Stack>
  );
}
