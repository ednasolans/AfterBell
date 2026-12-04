import { useQuery } from "@tanstack/react-query";

import { getCurrentCoordinates } from "@/lib/location";

import { DEFAULT_REGION, type MapRegion, regionAround } from "../region";
import { mapKeys } from "./mapKeys";

export interface StartRegion {
  region: MapRegion;
  // The phone gave its position, so the permission was granted
  located: boolean;
}

// Where the map opens: around the phone, or the default region when the
// customer does not give the location permission or it cannot be read
export async function findStartRegion(): Promise<StartRegion> {
  const coordinates = await getCurrentCoordinates();
  return coordinates
    ? { region: regionAround(coordinates), located: true }
    : { region: DEFAULT_REGION, located: false };
}

export function useStartRegion() {
  return useQuery({
    queryKey: mapKeys.startRegion(),
    queryFn: findStartRegion,
    staleTime: Infinity,
  });
}
