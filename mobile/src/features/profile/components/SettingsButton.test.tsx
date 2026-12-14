import { fireEvent, render, screen } from "@testing-library/react-native";

import { SettingsButton } from "./SettingsButton";

describe("SettingsButton", () => {
  it("is a button named Settings that reports the press", async () => {
    const onPress = jest.fn();
    await render(<SettingsButton onPress={onPress} />);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
