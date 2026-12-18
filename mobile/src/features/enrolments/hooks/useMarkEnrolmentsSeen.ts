import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { markEnrolmentsSeen } from "../api/unseenEnrolments";
import { enrolmentKeys } from "./enrolmentKeys";
import { useUnseenEnrolments } from "./useUnseenEnrolments";

// Clears the dot (#260) while the family is looking at its Enrolments tab:
// the profile is on screen and that tab is selected. The list is read again,
// so the request that was just accepted is there. If marking fails it is not
// tried again until the screen mounts again, so a failure never loops.
export function useMarkEnrolmentsSeen(isOpen: boolean) {
  const queryClient = useQueryClient();
  const { hasUnseen } = useUnseenEnrolments();
  const { mutate, isPending, isError } = useMutation({
    mutationFn: markEnrolmentsSeen,
    onSuccess: () => {
      queryClient.setQueryData(enrolmentKeys.unseen(), 0);
      return queryClient.invalidateQueries({ queryKey: enrolmentKeys.mine() });
    },
  });

  useEffect(() => {
    if (isOpen && hasUnseen && !isPending && !isError) {
      mutate();
    }
  }, [isOpen, hasUnseen, isPending, isError, mutate]);
}
