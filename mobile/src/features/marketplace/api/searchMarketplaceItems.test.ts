import { i18n } from "@/lib/i18n/i18n";
import { searchTooLongMessage, searchTooShortMessage } from "@/lib/searchText";
import {
  MARKETPLACE_ITEM,
  MARKETPLACE_ITEM_ROW,
} from "@/test-utils/marketplaceItemFixtures";

import { NO_MARKETPLACE_FILTERS } from "../types";
import { searchMarketplaceItems } from "./searchMarketplaceItems";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: unknown) => mockRpc(name, args) },
}));

beforeEach(() => mockRpc.mockReset());

describe("searchMarketplaceItems", () => {
  it("searches without text or filters and maps the rows", async () => {
    mockRpc.mockResolvedValue({ data: [MARKETPLACE_ITEM_ROW], error: null });

    await expect(
      searchMarketplaceItems("", NO_MARKETPLACE_FILTERS),
    ).resolves.toEqual([MARKETPLACE_ITEM]);

    expect(mockRpc).toHaveBeenCalledWith("search_marketplace_items", {
      p_query: "",
      p_categories: undefined,
      p_type: undefined,
      p_clothing_size: undefined,
      p_shoe_size: undefined,
      p_price_min: undefined,
      p_price_max: undefined,
      p_limit: 50,
    });
  });

  it("sends the trimmed text and every filter", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await searchMarketplaceItems("  shirt ", {
      categories: ["football", "swimming"],
      type: "clothing",
      clothingSize: "8y",
      shoeSize: 38,
      priceMin: 5,
      priceMax: 40,
    });

    expect(mockRpc).toHaveBeenCalledWith("search_marketplace_items", {
      p_query: "shirt",
      p_categories: ["football", "swimming"],
      p_type: "clothing",
      p_clothing_size: "8y",
      p_shoe_size: 38,
      p_price_min: 5,
      p_price_max: 40,
      p_limit: 50,
    });
  });

  it("rejects a text that is too short without calling the database", async () => {
    await expect(
      searchMarketplaceItems(" a ", NO_MARKETPLACE_FILTERS),
    ).rejects.toThrow(searchTooShortMessage());

    expect(mockRpc).not.toHaveBeenCalled();
  });

  it.each([
    ["search_unknown_category", "One of the selected sports does not exist."],
    ["search_unknown_item_type", "The item type is not valid."],
    ["search_unknown_clothing_size", "The clothing size is not valid."],
    ["search_invalid_shoe_size", "The shoe size must be from 16 to 48."],
    ["search_negative_price", "Prices cannot be negative."],
    [
      "search_invalid_price_range",
      "The minimum price cannot be higher than the maximum price.",
    ],
  ])("shows the message of the error %s", async (code, message) => {
    mockRpc.mockResolvedValue({ data: null, error: { message: code } });

    await expect(
      searchMarketplaceItems("", NO_MARKETPLACE_FILTERS),
    ).rejects.toThrow(message);
  });

  it("shows the error in the language of the interface", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: "search_unknown_item_type" },
    });
    await i18n.changeLanguage("es");
    try {
      await expect(
        searchMarketplaceItems("", NO_MARKETPLACE_FILTERS),
      ).rejects.toThrow("El tipo de artículo no es válido.");
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it.each([
    ["search_query_too_short", searchTooShortMessage()],
    ["search_query_too_long", searchTooLongMessage()],
  ])("shows the translated message of the error %s", async (code, message) => {
    mockRpc.mockResolvedValue({ data: null, error: { message: code } });

    await expect(
      searchMarketplaceItems("", NO_MARKETPLACE_FILTERS),
    ).rejects.toThrow(message);
  });

  it("keeps the message of an unknown error", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(
      searchMarketplaceItems("", NO_MARKETPLACE_FILTERS),
    ).rejects.toThrow("boom");
  });
});
