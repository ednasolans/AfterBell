import { fireEvent, render, screen } from "@testing-library/react-native";

import { SegmentedControl } from "./SegmentedControl";

const OPTIONS = [
  { value: "left", label: "Left side" },
  { value: "right", label: "Right side" },
] as const;

async function renderControl(selected: "left" | "right" = "left") {
  const onSelect = jest.fn();
  await render(
    <SegmentedControl
      options={OPTIONS}
      selected={selected}
      onSelect={onSelect}
      accessibilityLabel="Side"
    />,
  );
  return onSelect;
}

describe("SegmentedControl", () => {
  it("shows one radio per option inside a named group", async () => {
    await renderControl();

    // The group is not an accessible element itself, so it is found by its label
    expect(screen.getByLabelText("Side")).toBeOnTheScreen();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });

  it.each([
    ["left", "Left side", "Right side"],
    ["right", "Right side", "Left side"],
  ] as const)(
    "marks only the selected option (%s)",
    async (selected, checked, unchecked) => {
      await renderControl(selected);

      expect(
        screen.getByRole("radio", { name: checked, checked: true }),
      ).toBeOnTheScreen();
      expect(
        screen.getByRole("radio", { name: unchecked, checked: false }),
      ).toBeOnTheScreen();
    },
  );

  it("reports the value of the pressed option", async () => {
    const onSelect = await renderControl("left");

    await fireEvent.press(screen.getByRole("radio", { name: "Right side" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("right");
  });
});
