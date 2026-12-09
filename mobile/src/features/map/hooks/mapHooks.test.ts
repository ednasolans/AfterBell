import { renderHook, waitFor } from "@testing-library/react-native";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";

import { fetchActivitiesInArea } from "../api/mapApi";
import { DEFAULT_REGION, regionAround } from "../region";
import { BOUNDS, MAP_ACTIVITY } from "../testFixtures";
import { type MapBounds } from "../types";
import { useActivitiesInArea } from "./useActivitiesInArea";
import { findStartRegion, useStartRegion } from "./useStartRegion";

const mockGetCurrentCoordinates = jest.fn();
jest.mock("@/lib/location", () => ({
  getCurrentCoordinates: () => mockGetCurrentCoordinates(),
}));

jest.mock("../api/mapApi", () => ({
  fetchActivitiesInArea: jest.fn(),
}));
const mockFetchActivitiesInArea = jest.mocked(fetchActivitiesInArea);

function wrapper() {
  return createQueryClientWrapper(createTestQueryClient());
}

beforeEach(() => jest.clearAllMocks());

describe("findStartRegion", () => {
  it("opens around the phone when its position can be read", async () => {
    mockGetCurrentCoordinates.mockResolvedValue({
      latitude: 41.61,
      longitude: 0.62,
    });

    await expect(findStartRegion()).resolves.toEqual({
      region: regionAround({ latitude: 41.61, longitude: 0.62 }),
      located: true,
    });
  });

  it("opens the default region without the permission", async () => {
    mockGetCurrentCoordinates.mockResolvedValue(null);

    await expect(findStartRegion()).resolves.toEqual({
      region: DEFAULT_REGION,
      located: false,
    });
  });
});

describe("useStartRegion", () => {
  it("asks the phone for its position", async () => {
    mockGetCurrentCoordinates.mockResolvedValue(null);

    const { result } = await renderHook(() => useStartRegion(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.region).toEqual(DEFAULT_REGION);
    expect(mockGetCurrentCoordinates).toHaveBeenCalledTimes(1);
  });
});

describe("useActivitiesInArea", () => {
  it("loads the markers of the area", async () => {
    const area = { activities: [MAP_ACTIVITY], totalCount: 1 };
    mockFetchActivitiesInArea.mockResolvedValue(area);

    const { result } = await renderHook(() => useActivitiesInArea(BOUNDS), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current.data).toEqual(area));
    expect(mockFetchActivitiesInArea).toHaveBeenCalledWith(
      BOUNDS,
      NO_SEARCH_FILTERS,
    );
  });

  it("keeps the previous markers while a new area loads", async () => {
    const first = { activities: [MAP_ACTIVITY], totalCount: 1 };
    mockFetchActivitiesInArea
      .mockResolvedValueOnce(first)
      .mockReturnValueOnce(new Promise(() => {}));

    const { result, rerender } = await renderHook(
      ({ bounds }: { bounds: MapBounds }) => useActivitiesInArea(bounds),
      { wrapper: wrapper(), initialProps: { bounds: BOUNDS } },
    );
    await waitFor(() => expect(result.current.data).toEqual(first));

    await rerender({ bounds: { ...BOUNDS, maxLatitude: 41.8 } });

    await waitFor(() => expect(result.current.isFetching).toBe(true));
    expect(result.current.data).toEqual(first);
    expect(result.current.isPlaceholderData).toBe(true);
  });
});

describe("useActivitiesInArea with filters", () => {
  it("loads the area again when the filters change", async () => {
    const area = { activities: [MAP_ACTIVITY], totalCount: 1 };
    mockFetchActivitiesInArea.mockResolvedValue(area);
    const music = { ...NO_SEARCH_FILTERS, categories: ["music"] };

    const { result, rerender } = await renderHook(
      ({ filters }: { filters: typeof NO_SEARCH_FILTERS }) =>
        useActivitiesInArea(BOUNDS, filters),
      { wrapper: wrapper(), initialProps: { filters: NO_SEARCH_FILTERS } },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    await rerender({ filters: music });

    await waitFor(() =>
      expect(mockFetchActivitiesInArea).toHaveBeenLastCalledWith(BOUNDS, music),
    );
    expect(mockFetchActivitiesInArea).toHaveBeenCalledTimes(2);
  });
});
