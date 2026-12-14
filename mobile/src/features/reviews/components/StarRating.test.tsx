import { fireEvent, render, screen } from "@testing-library/react-native";

import { StarRating } from "./StarRating";

describe("StarRating", () => {
  it("chooses a rating", async () => {
    const onChange = jest.fn();
    await render(
      <StarRating value={null} onChange={onChange} label="Rating" />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "4 out of 5" }));

    expect(onChange).toHaveBeenCalledWith(4);
    expect(screen.getByText("Rating")).toBeOnTheScreen();
  });

  it("marks the chosen rating", async () => {
    await render(<StarRating value={3} onChange={jest.fn()} />);

    expect(screen.getByRole("radio", { name: "3 out of 5" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "4 out of 5" })).not.toBeChecked();
  });

  it("shows the error", async () => {
    await render(
      <StarRating value={null} onChange={jest.fn()} error="Choose a rating" />,
    );

    expect(screen.getByText("Choose a rating")).toBeOnTheScreen();
  });

  it("only shows the rating when it cannot be changed", async () => {
    await render(<StarRating value={4} />);

    expect(screen.getByLabelText("4 out of 5")).toBeOnTheScreen();
    expect(screen.queryByRole("radio")).not.toBeOnTheScreen();
  });
});
