import { fireEvent, render, screen } from "@testing-library/react-native";

import { ContactSellerButton } from "./ContactSellerButton";

describe("ContactSellerButton", () => {
  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    await render(<ContactSellerButton onPress={onPress} />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Contact the seller" }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
