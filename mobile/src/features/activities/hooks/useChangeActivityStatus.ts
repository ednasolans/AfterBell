import { useMutation, useQueryClient } from "@tanstack/react-query";

import { notifyNewActivity } from "@/features/notifications/api/notifyNewActivity";

import { changeActivityStatus } from "../api/changeActivityStatus";
import { activityKeys } from "./activityKeys";

export function useChangeActivityStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: changeActivityStatus,
    onSuccess: (_data, { id, status }) => {
      // Families interested in the category get a notification (#160). It
      // never blocks or fails the publication: the activity is already public.
      if (status === "published") {
        notifyNewActivity(id).catch(() => undefined);
      }
      // Lists, details and publication issues are now out of date
      return queryClient.invalidateQueries({ queryKey: activityKeys.all });
    },
  });
}