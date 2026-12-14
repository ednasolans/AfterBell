import { useMutation, useQueryClient } from "@tanstack/react-query";

import { updateActivityReview } from "../api/updateActivityReview";
import { reviewKeys } from "./reviewKeys";

export function useUpdateActivityReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateActivityReview,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
