import { render, screen } from "@testing-library/react-native";

import { MAP_ACTIVITY } from "../testFixtures";
import { MIX_COLORS } from "../markerColors";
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
  it("shows the number of activities at the position", async () => {
    await render(
      <CountMarker
        coordinates={MAP_ACTIVITY.coordinates}
        count={12}
        mix="activities"
      />,
    );

    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByTestId("marker").props.coordinate).toEqual(
      MAP_ACTIVITY.coordinates,
    );
  });

  it.each([
    ["activities", "3 activities, activities"],
    ["events", "3 activities, events"],
    ["mixed", "3 activities, activities and events"],
  ] as const)("has the colour and the name of %s", async (mix, label) => {
    await render(
      <CountMarker
        coordinates={MAP_ACTIVITY.coordinates}
        count={3}
        mix={mix}
      />,
    );

    expect(screen.getByLabelText(label)).toHaveStyle({
      backgroundColor: MIX_COLORS[mix],
    });
  });
});
