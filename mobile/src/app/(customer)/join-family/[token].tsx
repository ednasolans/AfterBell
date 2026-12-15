import { router, useLocalSearchParams } from "expo-router";

import { JoinFamily } from "@/features/family-profiles/components/JoinFamily";

// Opened from an invitation link (#251). Without a session the area guard
// sends the user to the login first, and then the link must be opened again.
export default function JoinFamilyScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();

  return (
    <JoinFamily
      token={token}
      onJoined={() => router.replace("/family-profiles")}
      onCancel={() => router.replace("/customer-home")}
    />
  );
}
