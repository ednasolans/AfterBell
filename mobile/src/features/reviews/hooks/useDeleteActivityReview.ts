import { useMutation, useQueryClient } from "@tanstack/react-query";

import { deleteActivityReview } from "../api/deleteActivityReview";
import { reviewKeys } from "./reviewKeys";

export function useDeleteActivityReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteActivityReview,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
