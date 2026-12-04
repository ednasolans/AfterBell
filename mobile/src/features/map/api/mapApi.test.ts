import { i18n } from "@/lib/i18n/i18n";
import {
  NO_SEARCH_FILTERS,
  searchFilterErrorMessage,
} from "@/lib/searchFilters";

import { BOUNDS, MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { mapErrorMessage, fetchActivitiesInArea } from "./mapApi";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: unknown) => mockRpc(name, args) },
}));

const ACTIVITY_ROW = {
  id: "activity-1",
  title: "Swimming for kids",
  type: "whole_year",
  category: "swimming",
  start_date: null,
  end_date: null,
  price: 30,
  price_period: "per_month",
  latitude: 41.61,
  longitude: 0.62,
  total_count: 3,
};

const EVENT_ROW = {
  ...ACTIVITY_ROW,
  id: "event-1",
  title: "Christmas concert",
  type: "event",
  category: "music",
  start_date: "2026-12-20",
  end_date: "2026-12-20",
  price: 5,
  price_period: "per_day",
  latitude: 41.62,
  longitude: 0.63,
};

beforeEach(() => mockRpc.mockReset());

describe("fetchActivitiesInArea", () => {
  it("sends the corners of the area", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await fetchActivitiesInArea(BOUNDS);

    expect(mockRpc).toHaveBeenCalledWith(
      "activities_in_bbox",
      expect.objectContaining({
        p_min_lng: 0.5,
        p_min_lat: 41.5,
        p_max_lng: 0.7,
        p_max_lat: 41.7,
        p_categories: undefined,
        p_age_min: undefined,
      }),
    );
  });

  it("sends the filters of the search", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await fetchActivitiesInArea(BOUNDS, {
      ...NO_SEARCH_FILTERS,
      categories: ["music"],
      ageMin: 6,
      ageMax: 6,
      city: " Lleida ",
    });

    expect(mockRpc).toHaveBeenCalledWith(
      "activities_in_bbox",
      expect.objectContaining({
        p_categories: ["music"],
        p_age_min: 6,
        p_age_max: 6,
        p_city: "Lleida",
      }),
    );
  });

  it("does not ask the database with invalid filters", async () => {
    await expect(
      fetchActivitiesInArea(BOUNDS, {
        ...NO_SEARCH_FILTERS,
        priceMin: 10,
      }),
    ).rejects.toThrow(
      searchFilterErrorMessage("search_price_period_required") ?? "",
    );
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("returns the markers and the total of the area", async () => {
    mockRpc.mockResolvedValue({ data: [ACTIVITY_ROW, EVENT_ROW], error: null });

    await expect(fetchActivitiesInArea(BOUNDS)).resolves.toEqual({
      activities: [MAP_ACTIVITY, MAP_EVENT],
      totalCount: 3,
    });
  });

  it("returns no markers and a total of 0 for an empty area", async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });

    await expect(fetchActivitiesInArea(BOUNDS)).resolves.toEqual({
      activities: [],
      totalCount: 0,
    });
  });

  it.each([
    ["map_invalid_bounds", "The visible area of the map is not valid."],
    ["map_unknown_type", "One of the selected types does not exist."],
    [
      "search_invalid_age_range",
      searchFilterErrorMessage("search_invalid_age_range") ?? "",
    ],
  ])("translates the error %s", async (code, message) => {
    mockRpc.mockResolvedValue({ data: null, error: { message: code } });

    await expect(fetchActivitiesInArea(BOUNDS)).rejects.toThrow(message);
  });

  it("hides unknown errors behind a generic message", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: "connection refused" },
    });

    await expect(fetchActivitiesInArea(BOUNDS)).rejects.toThrow(
      "The activities of the map could not be loaded.",
    );
  });
});

describe("mapErrorMessage", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("is in the language of the interface", async () => {
    await i18n.changeLanguage("ca");

    expect(mapErrorMessage("map_invalid_bounds")).toBe(
      "La zona visible del mapa no és vàlida.",
    );
    expect(mapErrorMessage("connection refused")).toBe(
      "No s'han pogut carregar les activitats del mapa.",
    );
  });
});
