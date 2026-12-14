import { act, renderHook, waitFor } from "@testing-library/react-native";

import { FAMILY_REVIEW } from "@/test-utils/reviewFixtures";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { createActivityReview } from "../api/createActivityReview";
import { deleteActivityReview } from "../api/deleteActivityReview";
import { fetchActivityReviews } from "../api/fetchActivityReviews";
import { fetchMyActivityReview } from "../api/fetchMyActivityReview";
import { updateActivityReview } from "../api/updateActivityReview";
import {
  LATEST_REVIEWS_COUNT,
  REVIEWS_PAGE_SIZE,
  type ActivityReview,
  type ActivityReviewForm,
} from "../types";
import { reviewKeys } from "./reviewKeys";
import { useCreateActivityReview } from "./useCreateActivityReview";
import { useDeleteActivityReview } from "./useDeleteActivityReview";
import { useActivityReviews } from "./useActivityReviews";
import { useLatestActivityReviews } from "./useLatestActivityReviews";
import { useMyActivityReview } from "./useMyActivityReview";
import { useUpdateActivityReview } from "./useUpdateActivityReview";

jest.mock("../api/fetchMyActivityReview", () => ({
  fetchMyActivityReview: jest.fn(),
}));
jest.mock("../api/fetchActivityReviews", () => ({
  fetchActivityReviews: jest.fn(),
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

function makeReviews(count: number): ActivityReview[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `review-${index}`,
    rating: 4,
    body: null,
    photoPaths: [],
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  }));
}

describe("useLatestActivityReviews", () => {
  it("loads the newest reviews of the activity", async () => {
    const reviews = makeReviews(2);
    jest.mocked(fetchActivityReviews).mockResolvedValue(reviews);
    const { wrapper } = setup();

    const { result } = await renderHook(
      () => useLatestActivityReviews("activity-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toEqual(reviews));
    expect(fetchActivityReviews).toHaveBeenCalledWith({
      activityId: "activity-1",
      limit: LATEST_REVIEWS_COUNT,
      offset: 0,
    });
  });
});

describe("useActivityReviews", () => {
  it("has a next page when the first one is full, and asks for its offset", async () => {
    jest
      .mocked(fetchActivityReviews)
      .mockResolvedValueOnce(makeReviews(REVIEWS_PAGE_SIZE))
      .mockResolvedValueOnce(makeReviews(1));
    const { wrapper } = setup();
    const { result } = await renderHook(
      () => useActivityReviews("activity-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    expect(fetchActivityReviews).toHaveBeenCalledWith({
      activityId: "activity-1",
      limit: REVIEWS_PAGE_SIZE,
      offset: 0,
    });

    await act(async () => {
      await result.current.fetchNextPage();
    });

    expect(fetchActivityReviews).toHaveBeenLastCalledWith({
      activityId: "activity-1",
      limit: REVIEWS_PAGE_SIZE,
      offset: REVIEWS_PAGE_SIZE,
    });
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
  });

  it("has no next page when the first one is not full", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(2));
    const { wrapper } = setup();
    const { result } = await renderHook(
      () => useActivityReviews("activity-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.hasNextPage).toBe(false);
  });
});
