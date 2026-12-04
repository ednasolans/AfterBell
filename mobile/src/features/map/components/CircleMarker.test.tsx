import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { MAP_ACTIVITY } from "../testFixtures";
import { MIX_COLORS } from "../markerColors";
import { CircleMarker } from "./CircleMarker";

jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  return {
    Marker: (props: Record<string, unknown>) => (
      <View testID="marker" {...props} />
    ),
  };
});

function renderCircle(onPress?: () => void) {
  return render(
    <CircleMarker
      coordinates={MAP_ACTIVITY.coordinates}
      mix="events"
      size={30}
      accessibilityLabel="Some marker"
      identifier="marker-1"
      onPress={onPress}
    >
      <Text>Inside</Text>
    </CircleMarker>,
  );
}

describe("CircleMarker", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("draws a centred circle of the size and colour of its mix", async () => {
    await renderCircle();

    const marker = screen.getByTestId("marker");
    expect(marker.props.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(marker.props.identifier).toBe("marker-1");
    expect(screen.getByLabelText("Some marker")).toHaveStyle({
      width: 30,
      height: 30,
      backgroundColor: MIX_COLORS.events,
    });
    expect(screen.getByText("Inside")).toBeTruthy();
  });

  it("stops redrawing the marker once it has been drawn", async () => {
    await renderCircle();
    expect(screen.getByTestId("marker").props.tracksViewChanges).toBe(true);

    await act(() => jest.advanceTimersByTime(500));

    expect(screen.getByTestId("marker").props.tracksViewChanges).toBe(false);
  });

  it("passes the press to the marker", async () => {
    const onPress = jest.fn();
    await renderCircle(onPress);

    expect(screen.getByTestId("marker").props.onPress).toBe(onPress);
  });
});
