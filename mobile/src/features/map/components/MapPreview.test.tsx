import { fireEvent, render, screen } from "@testing-library/react-native";

import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { MapPreview } from "./MapPreview";

const SAME_PLACE = { ...MAP_EVENT, coordinates: MAP_ACTIVITY.coordinates };

describe("MapPreview", () => {
  it("shows the card of one activity, without a title", async () => {
    await render(
      <MapPreview
        activities={[MAP_ACTIVITY]}
        onOpen={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(screen.getByText("Swimming for kids")).toBeTruthy();
    expect(screen.queryByRole("header")).toBeNull();
  });

  it("lists every activity of an address under a title", async () => {
    await render(
      <MapPreview
        activities={[MAP_ACTIVITY, SAME_PLACE]}
        onOpen={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(
      screen.getByRole("header", { name: "2 activities at this address" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Open/ })).toHaveLength(2);
  });

  it("opens the tapped activity", async () => {
    const onOpen = jest.fn();
    await render(
      <MapPreview
        activities={[MAP_ACTIVITY, SAME_PLACE]}
        onOpen={onOpen}
        onClose={jest.fn()}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Open Christmas concert" }),
    );

    expect(onOpen).toHaveBeenCalledWith(MAP_EVENT.id);
  });

  it("closes with its button", async () => {
    const onClose = jest.fn();
    await render(
      <MapPreview
        activities={[MAP_ACTIVITY]}
        onOpen={jest.fn()}
        onClose={onClose}
      />,
    );

    await fireEvent.press(
      screen.getByRole("button", { name: "Close preview" }),
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
