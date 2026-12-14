import {
  fireEvent,
  render as rtlRender,
  screen,
} from "@testing-library/react-native";
import { type ReactElement } from "react";

import {
  createQueryClientWrapper,
  createTestQueryClient,
} from "@/test-utils/queryClientWrapper";

import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { MapPreview } from "./MapPreview";
import { fetchActivityRatings } from "@/lib/activityRatings";

jest.mock("@/lib/activityRatings", () => ({
  fetchActivityRatings: jest.fn().mockResolvedValue(new Map()),
}));

const SAME_PLACE = { ...MAP_EVENT, coordinates: MAP_ACTIVITY.coordinates };

// The cards read the ratings with a query, so they need a QueryClientProvider
function render(ui: ReactElement) {
  return rtlRender(ui, {
    wrapper: createQueryClientWrapper(createTestQueryClient()),
  });
}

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

  it("shows the average rating of one activity and 'No reviews' for the other", async () => {
    jest
      .mocked(fetchActivityRatings)
      .mockResolvedValue(
        new Map([[MAP_ACTIVITY.id, { averageRating: 4.3, reviewCount: 12 }]]),
      );
    await render(
      <MapPreview
        activities={[MAP_ACTIVITY, SAME_PLACE]}
        onOpen={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(await screen.findByText("4,3 (12)")).toBeOnTheScreen();
    expect(screen.getByText("No reviews")).toBeOnTheScreen();
  });
});
