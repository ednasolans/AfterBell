import { fireEvent, render } from "@testing-library/react-native";

import { EventTypeShortcuts } from "./EventTypeShortcuts";

describe("EventTypeShortcuts", () => {
  it("shows every event type, marking the selected ones", async () => {
    const screen = await render(
      <EventTypeShortcuts selected={["cultural"]} onToggle={jest.fn()} />,
    );

    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
    expect(
      screen.getByRole("checkbox", { name: "Cultural" }).props
        .accessibilityState,
    ).toEqual({ checked: true });
    expect(
      screen.getByRole("checkbox", { name: "Sport" }).props.accessibilityState,
    ).toEqual({ checked: false });
  });

  it("toggles an event type", async () => {
    const onToggle = jest.fn();
    const screen = await render(
      <EventTypeShortcuts selected={[]} onToggle={onToggle} />,
    );

    await fireEvent.press(screen.getByRole("checkbox", { name: "Gastronomy" }));

    expect(onToggle).toHaveBeenCalledWith("gastronomy");
  });
});
