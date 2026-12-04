import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { fetchMarketplaceMaxPrice } from "../api/fetchMarketplaceMaxPrice";
import { type MarketplaceFilters, NO_MARKETPLACE_FILTERS } from "../types";
import { MarketplaceFilterPanel } from "./MarketplaceFilterPanel";

jest.mock("../api/fetchMarketplaceMaxPrice", () => ({
  fetchMarketplaceMaxPrice: jest.fn(),
}));
jest.mock("@/lib/categories", () => ({
  fetchCategories: jest.fn().mockResolvedValue([
    { name: "football", type: "collective" },
    { name: "swimming", type: "individual" },
  ]),
}));

async function renderPanel(
  filters: MarketplaceFilters = NO_MARKETPLACE_FILTERS,
) {
  const onApply = jest.fn();
  await render(<MarketplaceFilterPanel filters={filters} onApply={onApply} />, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
  return onApply;
}

async function apply() {
  await fireEvent.press(screen.getByRole("button", { name: "Apply filters" }));
}

beforeEach(() => {
  jest.mocked(fetchMarketplaceMaxPrice).mockReset();
  jest.mocked(fetchMarketplaceMaxPrice).mockResolvedValue(61);
});

describe("MarketplaceFilterPanel", () => {
  it("starts from the applied filters", async () => {
    await renderPanel({ ...NO_MARKETPLACE_FILTERS, categories: ["football"] });

    expect(
      screen.getByRole("checkbox", { name: "Football" }).props
        .accessibilityState,
    ).toEqual({ checked: true });
  });

  it("changes nothing until the filters are applied", async () => {
    const onApply = await renderPanel({
      ...NO_MARKETPLACE_FILTERS,
      categories: ["football"],
    });

    await fireEvent.press(screen.getByRole("checkbox", { name: "Swimming" }));
    expect(onApply).not.toHaveBeenCalled();

    await apply();

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ categories: ["football", "swimming"] }),
    );
  });

  it("lets only one type be chosen, and clears it when pressed again", async () => {
    await renderPanel();
    await fireEvent.press(screen.getByRole("radio", { name: "Clothing" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Footwear" }));

    expect(
      screen.getByRole("radio", { name: "Footwear" }).props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByRole("radio", { name: "Clothing" }).props.accessibilityState,
    ).toEqual({ selected: false });

    await fireEvent.press(screen.getByRole("radio", { name: "Footwear" }));

    expect(
      screen.getByRole("radio", { name: "Footwear" }).props.accessibilityState,
    ).toEqual({ selected: false });
  });

  it("shows no size without a type", async () => {
    await renderPanel();

    expect(screen.queryByText("Clothing size")).not.toBeOnTheScreen();
    expect(screen.queryByText("Shoe size (EU)")).not.toBeOnTheScreen();
  });

  it("applies a clothing size, and clears it when the type changes", async () => {
    const onApply = await renderPanel();
    await fireEvent.press(screen.getByRole("radio", { name: "Clothing" }));
    await fireEvent.press(screen.getByRole("radio", { name: "8 years" }));
    await apply();

    expect(onApply).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "clothing", clothingSize: "8y" }),
    );

    await fireEvent.press(screen.getByRole("radio", { name: "Footwear" }));
    await apply();

    expect(screen.queryByText("Clothing size")).not.toBeOnTheScreen();
    expect(onApply).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: "footwear",
        clothingSize: null,
        shoeSize: null,
      }),
    );
  });

  it("applies a shoe size as a number", async () => {
    const onApply = await renderPanel();
    await fireEvent.press(screen.getByRole("radio", { name: "Footwear" }));
    await fireEvent.press(screen.getByRole("radio", { name: "38" }));
    await apply();

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ type: "footwear", shoeSize: 38 }),
    );
  });

  it("applies the price range, leaving out the end of the slider", async () => {
    const onApply = await renderPanel();
    await fireEvent(
      await screen.findByTestId("price-slider"),
      "valueChange",
      [5, 61],
    );
    await apply();

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ priceMin: 5, priceMax: null }),
    );
  });

  it("shows a spinner while the prices load", async () => {
    jest
      .mocked(fetchMarketplaceMaxPrice)
      .mockReturnValue(new Promise(() => {}));
    await renderPanel();

    expect(screen.getByLabelText("Loading prices")).toBeOnTheScreen();
    expect(
      screen.getByRole("checkbox", { name: "Football" }),
    ).toBeOnTheScreen();
  });

  it("shows an error and loads the prices again when retrying", async () => {
    jest
      .mocked(fetchMarketplaceMaxPrice)
      .mockRejectedValueOnce(new Error("failed"));
    await renderPanel();

    expect(
      await screen.findByText("Prices could not be loaded."),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByTestId("price-slider")).toBeOnTheScreen();
    expect(fetchMarketplaceMaxPrice).toHaveBeenCalledTimes(2);
  });

  it.each([null, 0])("hides the price when the top is %s", async (top) => {
    jest.mocked(fetchMarketplaceMaxPrice).mockResolvedValue(top);
    await renderPanel();

    await waitFor(() =>
      expect(screen.queryByLabelText("Loading prices")).not.toBeOnTheScreen(),
    );
    expect(
      screen.queryByRole("header", { name: "Price" }),
    ).not.toBeOnTheScreen();
  });

  it("empties the draft with Reset, without applying", async () => {
    const onApply = await renderPanel({
      ...NO_MARKETPLACE_FILTERS,
      categories: ["football"],
      type: "clothing",
      clothingSize: "8y",
    });

    await fireEvent.press(screen.getByRole("button", { name: "Reset" }));

    expect(onApply).not.toHaveBeenCalled();
    expect(
      screen.getByRole("checkbox", { name: "Football" }).props
        .accessibilityState,
    ).toEqual({ checked: false });

    await apply();

    expect(onApply).toHaveBeenCalledWith(NO_MARKETPLACE_FILTERS);
  });
});
