import { fireEvent, render, screen } from "@testing-library/react-native";

import { FiltersButton } from "./FiltersButton";

describe("FiltersButton", () => {
  it("is just Filters when no filter is applied", async () => {
    await render(
      <FiltersButton count={0} expanded={false} onPress={jest.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Filters" })).toBeOnTheScreen();
  });

  it("says how many filters are applied", async () => {
    await render(
      <FiltersButton count={3} expanded={false} onPress={jest.fn()} />,
    );

    expect(
      screen.getByRole("button", { name: "Filters, 3 active" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("3")).toBeOnTheScreen();
  });

  it("tells whether the panel is expanded", async () => {
    await render(<FiltersButton count={0} expanded onPress={jest.fn()} />);

    expect(
      screen.getByRole("button", { name: "Filters" }).props.accessibilityState,
    ).toEqual({ expanded: true });
  });

  it("reports the press", async () => {
    const onPress = jest.fn();
    await render(
      <FiltersButton count={0} expanded={false} onPress={onPress} />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Filters" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
