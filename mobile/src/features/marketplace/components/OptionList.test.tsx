import { fireEvent, render, screen } from "@testing-library/react-native";

import { OptionList } from "./OptionList";

const OPTIONS = [
  { value: "chess", label: "Chess" },
  { value: "music", label: "Music" },
];

describe("OptionList", () => {
  it("shows the title as a header", async () => {
    await render(
      <OptionList
        title="Games"
        options={OPTIONS}
        selected={[]}
        onPress={jest.fn()}
        multiple
      />,
    );

    expect(screen.getByRole("header", { name: "Games" })).toBeOnTheScreen();
  });

  it("shows checkboxes, checking only the selected ones", async () => {
    await render(
      <OptionList
        title="Games"
        options={OPTIONS}
        selected={["music"]}
        onPress={jest.fn()}
        multiple
      />,
    );

    expect(
      screen.getByRole("checkbox", { name: "Music" }).props.accessibilityState,
    ).toEqual({ checked: true });
    expect(
      screen.getByRole("checkbox", { name: "Chess" }).props.accessibilityState,
    ).toEqual({ checked: false });
  });

  it("shows radio buttons when only one can be chosen", async () => {
    await render(
      <OptionList
        title="Games"
        options={OPTIONS}
        selected={["music"]}
        onPress={jest.fn()}
        multiple={false}
      />,
    );

    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
    expect(
      screen.getByRole("radio", { name: "Music" }).props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByRole("radio", { name: "Chess" }).props.accessibilityState,
    ).toEqual({ selected: false });
  });

  it("reports the value of the pressed option", async () => {
    const onPress = jest.fn();
    await render(
      <OptionList
        title="Games"
        options={OPTIONS}
        selected={[]}
        onPress={onPress}
        multiple
      />,
    );

    await fireEvent.press(screen.getByRole("checkbox", { name: "Chess" }));

    expect(onPress).toHaveBeenCalledWith("chess");
  });
});
