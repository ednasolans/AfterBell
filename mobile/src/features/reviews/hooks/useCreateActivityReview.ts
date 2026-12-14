import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createActivityReview } from "../api/createActivityReview";
import { reviewKeys } from "./reviewKeys";

export function useCreateActivityReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createActivityReview,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
