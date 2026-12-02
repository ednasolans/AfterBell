import { act, render, screen } from "@testing-library/react-native";

import { MAP_ACTIVITY } from "../testFixtures";
import { CountMarker, countSize } from "./CountMarker";

jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  return {
    Marker: (props: Record<string, unknown>) => (
      <View testID="marker" {...props} />
    ),
  };
});

describe("countSize", () => {
  it.each([
    [2, 32],
    [9, 32],
    [10, 40],
    [49, 40],
    [50, 48],
  ])("%i activities make a circle of %i points", (count, size) => {
    expect(countSize(count)).toBe(size);
  });
});

describe("CountMarker", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the number of activities at the position", async () => {
    await render(
      <CountMarker coordinates={MAP_ACTIVITY.coordinates} count={12} />,
    );

    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByLabelText("12 activities")).toBeTruthy();
    expect(screen.getByTestId("marker").props.coordinate).toEqual(
      MAP_ACTIVITY.coordinates,
    );
  });

  it("stops redrawing the marker once it has been drawn", async () => {
    await render(
      <CountMarker coordinates={MAP_ACTIVITY.coordinates} count={3} />,
    );
    expect(screen.getByTestId("marker").props.tracksViewChanges).toBe(true);

    await act(() => jest.advanceTimersByTime(500));

    expect(screen.getByTestId("marker").props.tracksViewChanges).toBe(false);
  });
});
