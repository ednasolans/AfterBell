import { render, screen } from "@testing-library/react-native";

import { RatingSummary } from "./RatingSummary";

describe("RatingSummary", () => {
  it("shows nothing while the rating is not known", async () => {
    await render(<RatingSummary rating={undefined} />);

    expect(screen.queryByText("No reviews")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/Average rating/)).not.toBeOnTheScreen();
  });

  it("says that there are no reviews", async () => {
    await render(<RatingSummary rating={null} />);

    expect(screen.getByText("No reviews")).toBeOnTheScreen();
  });

  it("shows the average and the number of reviews on a card", async () => {
    await render(
      <RatingSummary rating={{ averageRating: 4.3, reviewCount: 12 }} />,
    );

    expect(screen.getByText("4,3 (12)")).toBeOnTheScreen();
  });

  it("shows the average and the reviews in full", async () => {
    await render(
      <RatingSummary
        variant="full"
        rating={{ averageRating: 4.3, reviewCount: 12 }}
      />,
    );

    expect(screen.getByText("4,3 · 12 reviews")).toBeOnTheScreen();
  });

  it("uses the singular for one review", async () => {
    await render(
      <RatingSummary
        variant="full"
        rating={{ averageRating: 4, reviewCount: 1 }}
      />,
    );

    expect(screen.getByText("4,0 · 1 review")).toBeOnTheScreen();
  });

  it("describes the rating for screen readers", async () => {
    await render(
      <RatingSummary rating={{ averageRating: 4.3, reviewCount: 12 }} />,
    );

    expect(
      screen.getByLabelText("Average rating 4,3 out of 5, 12 reviews"),
    ).toBeOnTheScreen();
  });
});
