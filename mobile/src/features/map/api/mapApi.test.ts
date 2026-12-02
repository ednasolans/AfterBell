import { BOUNDS, MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import {
  MAP_ERROR_MESSAGES,
  MAP_LOAD_ERROR,
  fetchActivitiesInArea,
} from "./mapApi";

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

    expect(mockRpc).toHaveBeenCalledWith("activities_in_bbox", {
      p_min_lng: 0.5,
      p_min_lat: 41.5,
      p_max_lng: 0.7,
      p_max_lat: 41.7,
    });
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
    ["map_invalid_bounds", MAP_ERROR_MESSAGES.map_invalid_bounds],
    ["map_unknown_type", MAP_ERROR_MESSAGES.map_unknown_type],
    ["search_query_too_short", MAP_ERROR_MESSAGES.search_query_too_short],
  ])("translates the error %s", async (code, message) => {
    mockRpc.mockResolvedValue({ data: null, error: { message: code } });

    await expect(fetchActivitiesInArea(BOUNDS)).rejects.toThrow(message);
  });

  it("hides unknown errors behind a generic message", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: "connection refused" },
    });

    await expect(fetchActivitiesInArea(BOUNDS)).rejects.toThrow(MAP_LOAD_ERROR);
  });
});
