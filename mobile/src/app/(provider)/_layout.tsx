import { Stack } from "expo-router";

import AreaGuard from "@/features/auth/AreaGuard";
import { STACK_HEADER_OPTIONS } from "@/theme/header";

export default function GroupLayout() {
  return (
    <AreaGuard area="provider">
      <Stack screenOptions={STACK_HEADER_OPTIONS}>
        <Stack.Screen name="provider-home" options={{ title: "Home" }} />
        <Stack.Screen
          name="activities/index"
          options={{ title: "My activities" }}
        />
        <Stack.Screen
          name="activities/new"
          options={{ title: "New activity" }}
        />
        <Stack.Screen
          name="activities/[id]/edit"
          options={{ title: "Edit activity" }}
        />
        <Stack.Screen name="ai-profile" options={{ title: "AI profile" }} />
        <Stack.Screen
          name="technical-sheet"
          options={{ title: "Technical sheet" }}
        />
        <Stack.Screen
          name="requests"
          options={{ title: "Enrolment requests" }}
        />
      </Stack>
    </AreaGuard>
  );
}
