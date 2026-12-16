import { useQuery } from "@tanstack/react-query";

import { fetchUnseenEnrolmentsCount } from "../api/unseenEnrolments";
import { enrolmentKeys } from "./enrolmentKeys";

// A provider may accept a request while the app is open: the count is read
// again every minute, and when the app comes back to the foreground.
export const UNSEEN_REFETCH_INTERVAL_MS = 60_000;

// Whether the family has accepted requests it has not seen yet (#260)
export function useUnseenEnrolments() {
  const query = useQuery({
    queryKey: enrolmentKeys.unseen(),
    queryFn: fetchUnseenEnrolmentsCount,
    refetchInterval: UNSEEN_REFETCH_INTERVAL_MS,
  });
  return { ...query, hasUnseen: (query.data ?? 0) > 0 };
}
