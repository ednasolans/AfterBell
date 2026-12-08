import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";
import { FAMILY_REVIEW } from "@/test-utils/reviewFixtures";

import { fetchMyActivityReview } from "../api/fetchMyActivityReview";
import { type MyActivityReview } from "../types";
import { MyActivityReviewSection } from "./MyActivityReviewSection";

jest.mock("../api/fetchMyActivityReview", () => ({
  fetchMyActivityReview: jest.fn(),
}));

async function renderSection(data: MyActivityReview) {
  jest.mocked(fetchMyActivityReview).mockResolvedValue(data);
  const onOpenReview = jest.fn();
  await render(
    <MyActivityReviewSection activityId="a1" onOpenReview={onOpenReview} />,
    { wrapper: createQueryClientWrapper(createTestQueryClient()) },
  );
  return onOpenReview;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("MyActivityReviewSection", () => {
  it("shows nothing when the family cannot review", async () => {
    await renderSection({ review: null, canReview: false });

    // The title is shown while loading and disappears when there is nothing to show
    await waitFor(() =>
      expect(screen.queryByRole("header")).not.toBeOnTheScreen(),
    );
    expect(fetchMyActivityReview).toHaveBeenCalledWith("a1");
  });

  it("invites the family to write a review", async () => {
    const onOpenReview = await renderSection({ review: null, canReview: true });

    expect(
      await screen.findByText(
        "Your family was accepted in this activity. Tell other families what you think.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("header", { name: "Your review" }),
    ).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole("button", { name: "Write a review" }),
    );
    expect(onOpenReview).toHaveBeenCalled();
  });

  it("shows the review of the family and lets it edit it", async () => {
    const onOpenReview = await renderSection({
      review: FAMILY_REVIEW,
      canReview: false,
    });

    expect(await screen.findByLabelText("4 out of 5")).toBeOnTheScreen();
    expect(screen.getByText("Great")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Edit review" }));
    expect(onOpenReview).toHaveBeenCalled();
  });

  it("does not offer to edit a review of another member of the family", async () => {
    await renderSection({
      review: { ...FAMILY_REVIEW, isMine: false },
      canReview: false,
    });

    expect(
      await screen.findByText(
        "Your family has already reviewed this activity.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Edit review" }),
    ).not.toBeOnTheScreen();
  });

  it("offers to try again when the review cannot be loaded", async () => {
    jest
      .mocked(fetchMyActivityReview)
      .mockRejectedValueOnce(new Error("failed"));
    await render(
      <MyActivityReviewSection activityId="a1" onOpenReview={jest.fn()} />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );

    expect(
      await screen.findByText("Your review could not be loaded"),
    ).toBeOnTheScreen();
    jest
      .mocked(fetchMyActivityReview)
      .mockResolvedValue({ review: FAMILY_REVIEW, canReview: false });
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByLabelText("4 out of 5")).toBeOnTheScreen();
  });
});
