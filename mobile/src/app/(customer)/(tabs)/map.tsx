import { router } from "expo-router";

import { useActiveProfileAges } from "@/features/family-profiles/hooks/useActiveProfileAges";
import { MapTab } from "@/features/map/components/MapTab";

export default function MapScreen() {
  const profileAges = useActiveProfileAges();

  return (
    <MapTab
      profileAges={profileAges}
      onOpen={(id) =>
        router.push({ pathname: "/activities/[id]", params: { id } })
      }
    />
  );
}
