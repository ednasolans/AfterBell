// Query keys of the reviews. The lists of reviews of an activity (#208) go
// under the same root.
export const reviewKeys = {
  all: ["reviews"] as const,
  mine: (activityId: string) =>
    [...reviewKeys.all, "mine", activityId] as const,
};
