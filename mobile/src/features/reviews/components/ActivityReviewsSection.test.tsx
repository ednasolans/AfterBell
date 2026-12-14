import { fireEvent, render, screen } from "@testing-library/react-native";

import { fetchActivityRatings } from "@/lib/activityRatings";
import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchActivityReviews } from "../api/fetchActivityReviews";
import { type ActivityReview } from "../types";
import { ActivityReviewsSection } from "./ActivityReviewsSection";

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

function makeReviews(count: number): ActivityReview[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `review-${index}`,
    rating: 4,
    body: `Review text ${index}`,
    photoPaths: [],
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
  }));
}

function mockRating(reviewCount: number) {
  jest
    .mocked(fetchActivityRatings)
    .mockResolvedValue(
      new Map(
        reviewCount > 0
          ? [["activity-1", { averageRating: 4.3, reviewCount }]]
          : [],
      ),
    );
}

async function renderSection(onSeeAll = jest.fn()) {
  await render(
    <ActivityReviewsSection activityId="activity-1" onSeeAll={onSeeAll} />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return { onSeeAll };
}

beforeEach(() => {
  jest.resetAllMocks();
  mockRating(0);
});

describe("ActivityReviewsSection", () => {
  it("shows a spinner while the reviews load", async () => {
    jest.mocked(fetchActivityReviews).mockReturnValue(new Promise(() => {}));
    await renderSection();

    expect(screen.getByRole("header", { name: "Reviews" })).toBeOnTheScreen();
    expect(screen.queryByText("There are no reviews yet.")).toBeNull();
  });

  it("shows an error and loads again when asked", async () => {
    jest
      .mocked(fetchActivityReviews)
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(makeReviews(1));
    await renderSection();

    expect(
      await screen.findByText("The reviews could not be loaded"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Review text 0")).toBeOnTheScreen();
  });

  it("says that there are no reviews yet", async () => {
    jest.mocked(fetchActivityReviews).mockResolvedValue([]);
    await renderSection();

    expect(
      await screen.findByText("There are no reviews yet."),
    ).toBeOnTheScreen();
  });

  it("shows the average and the latest reviews, without a link up to three", async () => {
    mockRating(3);
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(3));
    await renderSection();

    expect(await screen.findByText("Review text 2")).toBeOnTheScreen();
    expect(screen.getByText("4,3 · 3 reviews")).toBeOnTheScreen();
    expect(screen.getAllByText("Verified family")).toHaveLength(3);
    expect(
      screen.queryByRole("button", { name: "See all reviews" }),
    ).not.toBeOnTheScreen();
  });

  it("links to all the reviews when there are more than three", async () => {
    mockRating(12);
    jest.mocked(fetchActivityReviews).mockResolvedValue(makeReviews(3));
    const { onSeeAll } = await renderSection();

    await fireEvent.press(
      await screen.findByRole("button", { name: "See all reviews" }),
    );

    expect(onSeeAll).toHaveBeenCalledTimes(1);
  });
});
