import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert } from "react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { deleteActivityReview } from "../api/deleteActivityReview";
import { DeleteReviewButton } from "./DeleteReviewButton";

jest.mock("../api/deleteActivityReview", () => ({
  deleteActivityReview: jest.fn(),
}));

async function renderButton() {
  const onDeleted = jest.fn();
  await render(
    <DeleteReviewButton reviewId="review-1" onDeleted={onDeleted} />,
    {
      wrapper: createQueryClientWrapper(createTestQueryClient()),
    },
  );
  return onDeleted;
}

// Presses the button of the confirmation with the given text
function pressAlertButton(alert: jest.SpyInstance, text: string) {
  const buttons = alert.mock.calls[0][2] ?? [];
  buttons
    .find((button: { text?: string }) => button.text === text)
    ?.onPress?.();
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("DeleteReviewButton", () => {
  it("asks for confirmation before deleting", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await renderButton();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete review" }),
    );

    expect(alert).toHaveBeenCalled();
    expect(deleteActivityReview).not.toHaveBeenCalled();
  });

  it("deletes the review once confirmed", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.mocked(deleteActivityReview).mockResolvedValue(undefined);
    const onDeleted = await renderButton();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete review" }),
    );
    pressAlertButton(alert, "Delete review");

    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(deleteActivityReview).toHaveBeenCalledWith(
      "review-1",
      expect.anything(),
    );
  });

  it("does not delete when the family keeps the review", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const onDeleted = await renderButton();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete review" }),
    );
    pressAlertButton(alert, "Keep it");

    expect(deleteActivityReview).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("shows why the review could not be deleted", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    jest.mocked(deleteActivityReview).mockRejectedValue(new Error("failed"));
    const onDeleted = await renderButton();

    await fireEvent.press(
      screen.getByRole("button", { name: "Delete review" }),
    );
    pressAlertButton(alert, "Delete review");

    expect(
      await screen.findByText("The review could not be deleted"),
    ).toBeOnTheScreen();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
