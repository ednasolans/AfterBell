import { LoadingView } from "@/components/LoadingView";

import { useStartRegion } from "../hooks/useStartRegion";
import { DEFAULT_REGION } from "../region";
import { ActivitiesMap } from "./ActivitiesMap";

// The map tab of customers. It waits for the location of the phone so the
// map opens around the family instead of jumping there.
export function MapTab() {
  const { data, isPending } = useStartRegion();

  if (isPending) {
    return <LoadingView />;
  }
  return (
    <ActivitiesMap
      initialRegion={data?.region ?? DEFAULT_REGION}
      showsUserLocation={data?.located ?? false}
    />
  );
}
