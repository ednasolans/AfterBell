import { renderHook, waitFor } from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchActivityRatings } from "./activityRatings";
import { type ActivityRating } from "./ratings";
import {
  activityRatingsKey,
  ratingOf,
  useActivityRatings,
} from "./useActivityRatings";

jest.mock("./activityRatings", () => ({ fetchActivityRatings: jest.fn() }));

const RATING: ActivityRating = { averageRating: 4.3, reviewCount: 12 };

beforeEach(() => {
  jest.resetAllMocks();
});

describe("ratingOf", () => {
  it("is not known without data", () => {
    expect(
      ratingOf({ data: undefined, isPlaceholderData: false }, "a1"),
    ).toBeUndefined();
  });

  it("gives the rating of the activity", () => {
    const data = new Map([["a1", RATING]]);

    expect(ratingOf({ data, isPlaceholderData: false }, "a1")).toBe(RATING);
  });

  it("says that the activity has no reviews", () => {
    const data = new Map([["a1", RATING]]);

    expect(ratingOf({ data, isPlaceholderData: false }, "a2")).toBeNull();
  });

  it("is not known when the data is a placeholder without the activity", () => {
    const data = new Map([["a1", RATING]]);

    expect(ratingOf({ data, isPlaceholderData: true }, "a2")).toBeUndefined();
  });
});

describe("activityRatingsKey", () => {
  it("is the same whatever the order of the ids", () => {
    expect(activityRatingsKey(["b", "a"])).toEqual(
      activityRatingsKey(["a", "b"]),
    );
  });

  it("starts with the root key of the reviews", () => {
    expect(activityRatingsKey(["a"])[0]).toBe("reviews");
  });

  it("does not change the ids it receives", () => {
    const ids = ["b", "a"];

    activityRatingsKey(ids);

    expect(ids).toEqual(["b", "a"]);
  });
});

describe("useActivityRatings", () => {
  it("does not ask for the ratings of no activities", async () => {
    const wrapper = createQueryClientWrapper(createTestQueryClient());

    await renderHook(() => useActivityRatings([]), { wrapper });

    expect(fetchActivityRatings).not.toHaveBeenCalled();
  });

  it("asks for the ratings of the activities", async () => {
    jest
      .mocked(fetchActivityRatings)
      .mockResolvedValue(new Map([["a1", RATING]]));
    const wrapper = createQueryClientWrapper(createTestQueryClient());

    const { result } = await renderHook(() => useActivityRatings(["a1"]), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchActivityRatings).toHaveBeenCalledWith(["a1"]);
    expect(result.current.data?.get("a1")).toEqual(RATING);
  });
});
