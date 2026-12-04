import { fireEvent, render, screen } from "@testing-library/react-native";

import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { ActivityMarker } from "./ActivityMarker";
import { MIX_COLORS } from "../markerColors";

jest.mock("react-native-maps", () => {
  const { View } = jest.requireActual("react-native");
  return {
    Marker: (props: Record<string, unknown>) => (
      <View testID="marker" {...props} />
    ),
  };
});

describe("ActivityMarker", () => {
  it("draws an activity in the colour of activities", async () => {
    await render(
      <ActivityMarker activity={MAP_ACTIVITY} onPress={jest.fn()} />,
    );

    expect(screen.getByLabelText("Activity: Swimming for kids")).toHaveStyle({
      backgroundColor: MIX_COLORS.activities,
    });
    expect(screen.getByTestId("marker").props.identifier).toBe(MAP_ACTIVITY.id);
  });

  it("counts a temporary activity as an activity", async () => {
    await render(
      <ActivityMarker
        activity={{ ...MAP_ACTIVITY, type: "temporary" }}
        onPress={jest.fn()}
      />,
    );

    expect(screen.getByLabelText("Temporary: Swimming for kids")).toHaveStyle({
      backgroundColor: MIX_COLORS.activities,
    });
  });

  it("draws an event in the colour of events", async () => {
    await render(<ActivityMarker activity={MAP_EVENT} onPress={jest.fn()} />);

    expect(screen.getByLabelText("Event: Christmas concert")).toHaveStyle({
      backgroundColor: MIX_COLORS.events,
    });
  });

  it("is placed at the activity and reports the press", async () => {
    const onPress = jest.fn();
    await render(<ActivityMarker activity={MAP_EVENT} onPress={onPress} />);

    const marker = screen.getByTestId("marker");
    expect(marker.props.coordinate).toEqual(MAP_EVENT.coordinates);
    await fireEvent.press(marker);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
