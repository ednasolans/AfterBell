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

import { createActivityReview } from "../api/createActivityReview";
import { fetchMyActivityReview } from "../api/fetchMyActivityReview";
import { updateActivityReview } from "../api/updateActivityReview";
import { type MyActivityReview } from "../types";
import { ActivityReviewEditor } from "./ActivityReviewEditor";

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
jest.mock("@/lib/photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (_bucket: string, path: string) => `https://cdn.test/${path}`,
}));

async function renderEditor(data: MyActivityReview) {
  jest.mocked(fetchMyActivityReview).mockResolvedValue(data);
  const onDone = jest.fn();
  await render(
    <ActivityReviewEditor activityId="activity-1" onDone={onDone} />,
    {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    },
  );
  return onDone;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("ActivityReviewEditor", () => {
  it("shows an error with a retry when the review cannot be loaded", async () => {
    jest.mocked(fetchMyActivityReview).mockRejectedValue(new Error("failed"));
    await render(
      <ActivityReviewEditor activityId="activity-1" onDone={jest.fn()} />,
      { wrapper: createQueryClientWrapper(createTestQueryClient()) },
    );

    expect(
      await screen.findByText("Your review could not be loaded"),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
  });

  it("explains that only accepted families can review", async () => {
    await renderEditor({ review: null, canReview: false });

    expect(
      await screen.findByText(
        "Only families accepted in this activity can review it.",
      ),
    ).toBeOnTheScreen();
  });

  it("shows the review of another member of the family as read only", async () => {
    await renderEditor({
      review: { ...FAMILY_REVIEW, isMine: false },
      canReview: false,
    });

    expect(
      await screen.findByText(
        "Your family has already reviewed this activity.",
      ),
    ).toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "Save changes" }),
    ).not.toBeOnTheScreen();
  });

  it("publishes a new review", async () => {
    jest.mocked(createActivityReview).mockResolvedValue("review-9");
    const onDone = await renderEditor({ review: null, canReview: true });

    await fireEvent.press(
      await screen.findByRole("radio", { name: "5 out of 5" }),
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Publish review" }),
    );

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(createActivityReview).toHaveBeenCalledWith(
      { activityId: "activity-1", form: { rating: 5, body: "", photos: [] } },
      expect.anything(),
    );
  });

  it("edits the review of the family and offers to delete it", async () => {
    jest.mocked(updateActivityReview).mockResolvedValue(undefined);
    const onDone = await renderEditor({
      review: FAMILY_REVIEW,
      canReview: false,
    });

    await fireEvent.press(
      await screen.findByRole("radio", { name: "5 out of 5" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(updateActivityReview).toHaveBeenCalledWith(
      expect.objectContaining({
        reviewId: "review-1",
        previousPhotos: FAMILY_REVIEW.photoPaths,
      }),
      expect.anything(),
    );
    expect(
      screen.getByRole("button", { name: "Delete review" }),
    ).toBeOnTheScreen();
  });
});
