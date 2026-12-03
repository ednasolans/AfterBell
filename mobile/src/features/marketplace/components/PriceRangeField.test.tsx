import { fireEvent, render, screen } from "@testing-library/react-native";

import { PriceRangeField } from "./PriceRangeField";

async function renderField(priceMin: number | null, priceMax: number | null) {
  const onChange = jest.fn();
  await render(
    <PriceRangeField
      top={61}
      priceMin={priceMin}
      priceMax={priceMax}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe("PriceRangeField", () => {
  it("shows the whole range without limits", async () => {
    await renderField(null, null);

    expect(screen.getByText("0 € – 61 €")).toBeOnTheScreen();
  });

  it("shows the limits it receives", async () => {
    await renderField(5, 40);

    expect(screen.getByText("5 € – 40 €")).toBeOnTheScreen();
  });

  it("does not show a maximum above the top", async () => {
    await renderField(null, 100);

    expect(screen.getByText("0 € – 61 €")).toBeOnTheScreen();
  });

  it("reports the values of the slider as limits, leaving out the ends", async () => {
    const onChange = await renderField(null, null);

    await fireEvent(screen.getByTestId("price-slider"), "valueChange", [5, 61]);

    expect(onChange).toHaveBeenCalledWith({ priceMin: 5, priceMax: null });
  });

  it("moves a thumb one euro with the accessibility actions", async () => {
    const onChange = await renderField(null, null);

    await fireEvent(
      screen.getByRole("adjustable", { name: "Maximum price" }),
      "accessibilityAction",
      { nativeEvent: { actionName: "decrement" } },
    );

    expect(onChange).toHaveBeenCalledWith({ priceMin: null, priceMax: 60 });

    await fireEvent(
      screen.getByRole("adjustable", { name: "Minimum price" }),
      "accessibilityAction",
      { nativeEvent: { actionName: "increment" } },
    );

    expect(onChange).toHaveBeenLastCalledWith({ priceMin: 1, priceMax: null });
  });
});
