import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions, Linking } from "react-native";

import { regionToZoom } from "../clusters";
import { useActivitiesInArea } from "../hooks/useActivitiesInArea";
import { DEFAULT_REGION, type MapRegion, regionToBounds } from "../region";
import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { ActivitiesMap, MAP_TILE_URL } from "./ActivitiesMap";
import { CARTO_ATTRIBUTION_URL, OSM_COPYRIGHT_URL } from "./MapAttribution";

const mockAnimateToRegion = jest.fn();

// The native map cannot run in Jest: each part is a View with its props, and
// the map gives its ref the method that moves it
jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  const { useImperativeHandle } = jest.requireActual("react");
  const part = (testID: string) =>
    function MapPart(props: Record<string, unknown>) {
      return <View testID={testID} {...props} />;
    };
  function MapView({
    ref,
    ...props
  }: Record<string, unknown> & { ref?: unknown }) {
    useImperativeHandle(ref, () => ({ animateToRegion: mockAnimateToRegion }));
    return <View testID="map" {...props} />;
  }
  return {
    __esModule: true,
    default: MapView,
    Marker: part("marker"),
    UrlTile: part("tile"),
  };
});

// Around MAP_ACTIVITY and MAP_EVENT (about 1 km apart): the whole province,
// where they are grouped, and a few streets, where they are separate
const FAR: MapRegion = {
  latitude: 41.615,
  longitude: 0.625,
  latitudeDelta: 1,
  longitudeDelta: 1,
};
const CLOSE: MapRegion = { ...FAR, latitudeDelta: 0.03, longitudeDelta: 0.03 };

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

  it("shows a marker with the title of every activity when close", async () => {
    mockArea({
      data: { activities: [MAP_ACTIVITY, MAP_EVENT], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={CLOSE} />);

    const markers = screen.getAllByTestId("marker");
    expect(markers.map((marker) => marker.props.title)).toEqual([
      "Swimming for kids",
      "Christmas concert",
    ]);
    expect(markers[0].props.coordinate).toEqual(MAP_ACTIVITY.coordinates);
    expect(screen.queryByText(/Zoom in/)).toBeNull();
  });

  it("groups nearby activities in a circle with their number when far", async () => {
    mockArea({
      data: { activities: [MAP_ACTIVITY, MAP_EVENT], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={FAR} />);

    expect(screen.getAllByTestId("marker")).toHaveLength(1);
    expect(screen.getByLabelText("2 activities")).toBeTruthy();
  });

  it("zooms in until the group splits when it is tapped", async () => {
    mockArea({
      data: { activities: [MAP_ACTIVITY, MAP_EVENT], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={FAR} />);

    await fireEvent.press(screen.getByTestId("marker"));

    expect(mockAnimateToRegion).toHaveBeenCalledTimes(1);
    const [region] = mockAnimateToRegion.mock.calls[0] as [MapRegion];
    const width = Dimensions.get("window").width;
    expect(regionToZoom(region, width)).toBeGreaterThan(
      regionToZoom(FAR, width),
    );
  });

  it("groups again when the map moves away", async () => {
    mockArea({
      data: { activities: [MAP_ACTIVITY, MAP_EVENT], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={CLOSE} />);
    expect(screen.getAllByTestId("marker")).toHaveLength(2);

    await fireEvent(screen.getByTestId("map"), "regionChangeComplete", FAR);

    expect(screen.getByLabelText("2 activities")).toBeTruthy();
  });

  it("keeps the activities of the same address together", async () => {
    const sameAddress = { ...MAP_ACTIVITY, id: "activity-2" };
    mockArea({
      data: { activities: [MAP_ACTIVITY, sameAddress], totalCount: 2 },
    });
    await render(<ActivitiesMap initialRegion={CLOSE} />);

    const marker = screen.getByTestId("marker");
    expect(marker.props.title).toBe("2 activities at this address");
    await fireEvent.press(marker);
    expect(mockAnimateToRegion).not.toHaveBeenCalled();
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
