import { act, renderHook, waitFor } from "@testing-library/react-native";

import { FAMILY_REVIEW } from "@/test-utils/reviewFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { createActivityReview } from "../api/createActivityReview";
import { deleteActivityReview } from "../api/deleteActivityReview";
import { fetchMyActivityReview } from "../api/fetchMyActivityReview";
import { updateActivityReview } from "../api/updateActivityReview";
import { type ActivityReviewForm } from "../types";
import { reviewKeys } from "./reviewKeys";
import { useCreateActivityReview } from "./useCreateActivityReview";
import { useDeleteActivityReview } from "./useDeleteActivityReview";
import { useMyActivityReview } from "./useMyActivityReview";
import { useUpdateActivityReview } from "./useUpdateActivityReview";

jest.mock("../api/fetchMyActivityReview", () => ({
  fetchMyActivityReview: jest.fn(),
}));
jest.mock("../api/createActivityReview", () => ({
  createActivityReview: jest.fn(),
}));
jest.mock("../api/updateActivityReview", () => ({
  updateActivityReview: jest.fn(),
}));
jest.mock("../api/deleteActivityReview", () => ({
  deleteActivityReview: jest.fn(),
}));

const FORM: ActivityReviewForm = { rating: 4, body: "Great", photos: [] };
const CREATE = { activityId: "activity-1", form: FORM };
const UPDATE = { reviewId: "review-1", form: FORM, previousPhotos: [] };

function setup() {
  const queryClient = createTestQueryClient();
  const invalidate = jest.spyOn(queryClient, "invalidateQueries");
  return { invalidate, wrapper: createQueryClientWrapper(queryClient) };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("useMyActivityReview", () => {
  it("loads the review of the family for the activity", async () => {
    const data = { review: FAMILY_REVIEW, canReview: false };
    jest.mocked(fetchMyActivityReview).mockResolvedValue(data);
    const { wrapper } = setup();

    const { result } = await renderHook(
      () => useMyActivityReview("activity-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMyActivityReview).toHaveBeenCalledWith("activity-1");
    expect(result.current.data).toEqual(data);
  });
});

describe.each([
  ["create", useCreateActivityReview, createActivityReview, CREATE],
  ["update", useUpdateActivityReview, updateActivityReview, UPDATE],
  ["delete", useDeleteActivityReview, deleteActivityReview, "review-1"],
] as const)("the %s mutation", (_name, useMutationHook, api, input) => {
  it("calls the api and refreshes the reviews on success", async () => {
    jest.mocked(api as jest.Mock).mockResolvedValue(undefined);
    const { wrapper, invalidate } = setup();
    const { result } = await renderHook(() => useMutationHook(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(input as never);
    });

    expect(api).toHaveBeenCalledWith(input, expect.anything());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: reviewKeys.all });
  });

  it("does not refresh the reviews when it fails", async () => {
    jest.mocked(api as jest.Mock).mockRejectedValue(new Error("failed"));
    const { wrapper, invalidate } = setup();
    const { result } = await renderHook(() => useMutationHook(), { wrapper });

    await act(async () => {
      result.current.mutate(input as never);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).not.toHaveBeenCalled();
  });
});
