import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { useActivitiesInArea } from "../hooks/useActivitiesInArea";
import { DEFAULT_REGION, regionToBounds } from "../region";
import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { ActivitiesMap, MAP_TILE_URL } from "./ActivitiesMap";
import { CARTO_ATTRIBUTION_URL, OSM_COPYRIGHT_URL } from "./MapAttribution";

// The native map cannot run in Jest: each part is a View with its props
jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  const part = (testID: string) =>
    function MapPart(props: Record<string, unknown>) {
      return <View testID={testID} {...props} />;
    };
  return {
    __esModule: true,
    default: part("map"),
    Marker: part("marker"),
    UrlTile: part("tile"),
  };
});

jest.mock("../hooks/useActivitiesInArea", () => ({
  useActivitiesInArea: jest.fn(),
}));
const mockUseActivitiesInArea = jest.mocked(useActivitiesInArea);

const mockRefetch = jest.fn();

function mockArea(
  result: Partial<{
    data: { activities: (typeof MAP_ACTIVITY)[]; totalCount: number };
    error: Error | null;
    isFetching: boolean;
  }>,
) {
  mockUseActivitiesInArea.mockReturnValue({
    data: undefined,
    error: null,
    isFetching: false,
    refetch: mockRefetch,
    ...result,
  } as unknown as ReturnType<typeof useActivitiesInArea>);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});

afterEach(() => jest.useRealTimers());

describe("ActivitiesMap", () => {
  it("shows the retina Voyager tiles with their attribution", async () => {
    mockArea({});
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    const tile = screen.getByTestId("tile");
    expect(tile.props.urlTemplate).toBe(MAP_TILE_URL);
    expect(tile.props.tileSize).toBe(512);
    expect(screen.getByText("© OpenStreetMap contributors")).toBeTruthy();
    expect(screen.getByText("© CARTO")).toBeTruthy();
  });

  it("opens the OpenStreetMap and CARTO pages from the attribution", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    mockArea({});
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    await fireEvent.press(screen.getByText("© OpenStreetMap contributors"));
    await fireEvent.press(screen.getByText("© CARTO"));

    expect(openURL).toHaveBeenNthCalledWith(1, OSM_COPYRIGHT_URL);
    expect(openURL).toHaveBeenNthCalledWith(2, CARTO_ATTRIBUTION_URL);
  });

  it("starts with the initial region and the location of the phone", async () => {
    mockArea({});
    await render(
      <ActivitiesMap initialRegion={DEFAULT_REGION} showsUserLocation />,
    );

    const map = screen.getByTestId("map");
    expect(map.props.initialRegion).toEqual(DEFAULT_REGION);
    expect(map.props.showsUserLocation).toBe(true);
    expect(mockUseActivitiesInArea).toHaveBeenCalledWith(
      regionToBounds(DEFAULT_REGION),
    );
  });

  it("shows a marker with the title of every activity and event", async () => {
    mockArea({
      data: { activities: [MAP_ACTIVITY, MAP_EVENT], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    const markers = screen.getAllByTestId("marker");
    expect(markers.map((marker) => marker.props.title)).toEqual([
      "Swimming for kids",
      "Christmas concert",
    ]);
    expect(markers[0].props.coordinate).toEqual(MAP_ACTIVITY.coordinates);
    expect(screen.queryByText(/Zoom in/)).toBeNull();
  });

  it("asks to zoom in when the area has more activities than markers", async () => {
    mockArea({ data: { activities: [MAP_ACTIVITY], totalCount: 600 } });
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    expect(screen.getByText("Zoom in to see all the activities")).toBeTruthy();
  });

  it("loads the new area once the map stops moving", async () => {
    mockArea({});
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);
    const moved = { ...DEFAULT_REGION, latitude: 41.5 };

    await fireEvent(screen.getByTestId("map"), "regionChangeComplete", moved);
    expect(mockUseActivitiesInArea).toHaveBeenLastCalledWith(
      regionToBounds(DEFAULT_REGION),
    );

    await act(() => jest.advanceTimersByTime(300));
    expect(mockUseActivitiesInArea).toHaveBeenLastCalledWith(
      regionToBounds(moved),
    );
  });

  it("shows a spinner while the markers load", async () => {
    mockArea({ isFetching: true });
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    expect(screen.getByLabelText("Loading activities")).toBeTruthy();
  });

  it("shows the error and tries again when it is tapped", async () => {
    mockArea({ error: new Error("No connection.") });
    await render(<ActivitiesMap initialRegion={DEFAULT_REGION} />);

    await fireEvent.press(screen.getByText("No connection. Tap to retry."));

    expect(mockRefetch).toHaveBeenCalled();
  });
});
