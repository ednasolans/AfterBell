import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { fetchActivityRatings } from "@/lib/activityRatings";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchActivityReviews } from "../api/fetchActivityReviews";
import { REVIEWS_PAGE_SIZE, type ActivityReview } from "../types";
import { ActivityReviewsList } from "./ActivityReviewsList";

jest.mock("@/lib/activityRatings", () => ({
  fetchActivityRatings: jest.fn(),
}));
jest.mock("../api/fetchActivityReviews", () => ({
  fetchActivityReviews: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) =>
    `https://cdn.test/${bucket}/${path}`,
}));

function makeReviews(count: number, from = 0): ActivityReview[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `review-${from + index}`,
    rating: 4,
    body: `Review text ${from + index}`,
    photoPaths: [],
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  }));
}

async function renderList() {
  await render(<ActivityReviewsList activityId="activity-1" />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  jest
    .mocked(fetchActivityRatings)
    .mockResolvedValue(
      new Map([["activity-1", { averageRating: 4.3, reviewCount: 25 }]]),
    );
});

describe("ActivityReviewsList", () => {
  it("shows a spinner while it loads", async () => {
    jest.mocked(fetchActivityReviews).mockReturnValue(new Promise(() => {}));
    await renderList();

    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("shows an error and loads again when asked", async () => {
    jest
      .mocked(fetchActivityReviews)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(makeReviews(1));
    await renderList();

    await fireEvent.press(
      await screen.findByRole("button", { name: "Try again" }),
    );

    expect(await screen.findByText("Review text 0")).toBeOnTheScreen();
  });

  it("says that there are no reviews yet", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue([]);
    await renderList();

    expect(
      await screen.findByText("There are no reviews yet."),
    ).toBeOnTheScreen();
  });

  it("shows the average above the reviews", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(2));
    await renderList();

    expect(await screen.findByText("Review text 1")).toBeOnTheScreen();
    expect(await screen.findByText("4,3 · 25 reviews")).toBeOnTheScreen();
  });

  it("loads the next page at the end of the list", async () => {
    jest
      .mocked(fetchActivityReviews)
      .mockResolvedValueOnce(makeReviews(REVIEWS_PAGE_SIZE))
      .mockResolvedValueOnce(makeReviews(1, REVIEWS_PAGE_SIZE));
    await renderList();

    await fireEvent(
      await screen.findByTestId("activity-reviews-list"),
      "endReached",
    );

    await waitFor(() => expect(fetchActivityReviews).toHaveBeenCalledTimes(2));
    expect(fetchActivityReviews).toHaveBeenLastCalledWith({
      activityId: "activity-1",
      limit: REVIEWS_PAGE_SIZE,
      offset: REVIEWS_PAGE_SIZE,
    });
  });

  it("does not ask for more when the last page was short", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(2));
    await renderList();

    await fireEvent(
      await screen.findByTestId("activity-reviews-list"),
      "endReached",
    );

    expect(fetchActivityReviews).toHaveBeenCalledTimes(1);
  });

  it("loads the reviews again when the list is pulled", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(1));
    await renderList();

    await fireEvent(
      await screen.findByTestId("activity-reviews-list"),
      "refresh",
    );

    expect(fetchActivityReviews).toHaveBeenCalledTimes(2);
  });
});
