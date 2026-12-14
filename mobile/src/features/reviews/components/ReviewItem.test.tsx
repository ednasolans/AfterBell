import { fireEvent, render, screen } from "@testing-library/react-native";

import { formatDate } from "@/lib/dates";

import { type ActivityReview } from "../types";
import { ReviewItem } from "./ReviewItem";

jest.mock("@/lib/photoStorage", () => ({
  photoUrl: (bucket: string, path: string) =>
    `https://cdn.test/${bucket}/${path}`,
}));

const REVIEW: ActivityReview = {
  id: "review-1",
  rating: 4,
  body: "Great teachers",
  photoPaths: ["review-1/a.jpg", "review-1/b.jpg"],
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

describe("ReviewItem", () => {
  it("shows the rating, the date and the text, without an author name", async () => {
    await render(<ReviewItem review={REVIEW} />);

    expect(screen.getByText("Verified family")).toBeOnTheScreen();
    expect(screen.getByLabelText("4 out of 5")).toBeOnTheScreen();
    expect(screen.getByText(formatDate("2026-12-01"))).toBeOnTheScreen();
    expect(screen.getByText("Great teachers")).toBeOnTheScreen();
  });

  it("marks a review that was edited", async () => {
    await render(
      <ReviewItem review={{ ...REVIEW, updatedAt: "2026-12-03T10:00:00Z" }} />,
    );

    expect(
      screen.getByText(`${formatDate("2026-12-01")} (edited)`),
    ).toBeOnTheScreen();
  });

  it("does not mark a review that was not edited", async () => {
    await render(<ReviewItem review={REVIEW} />);

    expect(screen.queryByText(/edited/)).not.toBeOnTheScreen();
  });

  it("shows a review without text", async () => {
    await render(<ReviewItem review={{ ...REVIEW, body: null }} />);

    expect(screen.queryByText("Great teachers")).not.toBeOnTheScreen();
    expect(screen.getByText("Verified family")).toBeOnTheScreen();
  });

  it("opens the photos from a thumbnail and closes them", async () => {
    await render(<ReviewItem review={REVIEW} />);
    expect(
      screen.queryByRole("button", { name: "Close photos" }),
    ).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Open photo 2" }));
    expect(screen.getByText("2 / 2")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Close photos" }));
    expect(
      screen.queryByRole("button", { name: "Close photos" }),
    ).not.toBeOnTheScreen();
  });

  it("has no thumbnails without photos", async () => {
    await render(<ReviewItem review={{ ...REVIEW, photoPaths: [] }} />);

    expect(
      screen.queryByRole("button", { name: /^Open photo/ }),
    ).not.toBeOnTheScreen();
  });
});
