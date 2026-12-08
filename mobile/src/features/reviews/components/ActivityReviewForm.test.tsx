import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { type ActivityReviewForm as FormValues } from "../types";
import { ActivityReviewForm } from "./ActivityReviewForm";

jest.mock("@/lib/photoPicker", () => ({
  pickFromLibrary: jest.fn(),
  takePhoto: jest.fn(),
}));
jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (_bucket: string, path: string) => `https://cdn.test/${path}`,
}));

async function renderForm(
  props: Partial<React.ComponentProps<typeof ActivityReviewForm>> = {},
) {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  const onSaved = jest.fn();
  await render(
    <ActivityReviewForm
      submitLabel="Publish review"
      onSubmit={onSubmit}
      isSaving={false}
      saveError={null}
      onSaved={onSaved}
      {...props}
    />,
  );
  return { onSubmit, onSaved };
}

describe("ActivityReviewForm", () => {
  it("does not save without a rating and shows the error", async () => {
    const { onSubmit, onSaved } = await renderForm();

    await fireEvent.press(
      screen.getByRole("button", { name: "Publish review" }),
    );

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByText("Choose a rating from 1 to 5")).toBeOnTheScreen();
  });

  it("saves the rating and the text", async () => {
    const { onSubmit, onSaved } = await renderForm();

    await fireEvent.press(screen.getByRole("radio", { name: "5 out of 5" }));
    await fireEvent.changeText(
      screen.getByLabelText("Your opinion (optional)"),
      "Great",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Publish review" }),
    );

    expect(onSubmit).toHaveBeenCalledWith({
      rating: 5,
      body: "Great",
      photos: [],
    });
    expect(onSaved).toHaveBeenCalled();
  });

  it("does not call onSaved when saving fails", async () => {
    const { onSaved } = await renderForm({
      onSubmit: jest.fn().mockRejectedValue(new Error("failed")),
    });

    await fireEvent.press(screen.getByRole("radio", { name: "5 out of 5" }));
    await fireEvent.press(
      screen.getByRole("button", { name: "Publish review" }),
    );

    expect(onSaved).not.toHaveBeenCalled();
  });

  it("shows the translated message of a known error", async () => {
    await renderForm({
      saveError: new Error("Your family has already reviewed this activity"),
    });

    expect(
      screen.getByText("Your family has already reviewed this activity."),
    ).toBeOnTheScreen();
  });

  it("shows a generic message for an unknown error", async () => {
    await renderForm({ saveError: new Error("connection lost") });

    expect(screen.getByText("The review could not be saved")).toBeOnTheScreen();
  });

  it("shows the saved values to edit the review", async () => {
    const initialForm: FormValues = {
      rating: 3,
      body: "Good",
      photos: [{ kind: "saved", path: "review-1/a.jpg" }],
    };

    await renderForm({ initialForm, submitLabel: "Save changes" });

    expect(
      screen.getByRole("header", { name: "Edit your review" }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "3 out of 5" })).toBeChecked();
    expect(screen.getByDisplayValue("Good")).toBeOnTheScreen();
    expect(screen.getByLabelText("Photo 1")).toBeOnTheScreen();
  });

  it("shows the content under the button", async () => {
    await renderForm({ children: <Text>Extra content</Text> });

    expect(screen.getByText("Extra content")).toBeOnTheScreen();
  });
});
