import { fireEvent, render, screen } from "@testing-library/react-native";

import { SizeGrid } from "./SizeGrid";

const OPTIONS = [
  { value: "s", label: "S" },
  { value: "m", label: "M" },
];

describe("SizeGrid", () => {
  it("marks only the chosen size", async () => {
    await render(
      <SizeGrid
        title="Size"
        options={OPTIONS}
        selected="m"
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByRole("header", { name: "Size" })).toBeOnTheScreen();
    expect(
      screen.getByRole("radio", { name: "M" }).props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByRole("radio", { name: "S" }).props.accessibilityState,
    ).toEqual({ selected: false });
  });

  it("chooses a size that was not chosen", async () => {
    const onChange = jest.fn();
    await render(
      <SizeGrid
        title="Size"
        options={OPTIONS}
        selected="m"
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "S" }));

    expect(onChange).toHaveBeenCalledWith("s");
  });

  it("clears the chosen size when it is pressed again", async () => {
    const onChange = jest.fn();
    await render(
      <SizeGrid
        title="Size"
        options={OPTIONS}
        selected="m"
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByRole("radio", { name: "M" }));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});
