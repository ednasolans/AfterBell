import { fireEvent, render, screen } from "@testing-library/react-native";

import { formatDateRange } from "@/lib/dates";

import { MAP_ACTIVITY, MAP_EVENT } from "../testFixtures";
import { MapPreviewCard } from "./MapPreviewCard";

describe("MapPreviewCard", () => {
  it("shows the name, type, category and price of an activity", async () => {
    await render(
      <MapPreviewCard activity={MAP_ACTIVITY} onPress={jest.fn()} />,
    );

    expect(screen.getByText("Swimming for kids")).toBeTruthy();
    expect(screen.getByText(/^Activity · /)).toBeTruthy();
    expect(screen.getByText("30 € per month")).toBeTruthy();
  });

  it("shows the dates of an event", async () => {
    await render(<MapPreviewCard activity={MAP_EVENT} onPress={jest.fn()} />);

    expect(screen.getByText(/^Event · /)).toBeTruthy();
    expect(
      screen.getByText(formatDateRange("2026-12-20", "2026-12-20") ?? ""),
    ).toBeTruthy();
  });

  it("has no dates for an activity of the whole year", async () => {
    await render(
      <MapPreviewCard activity={MAP_ACTIVITY} onPress={jest.fn()} />,
    );

    expect(screen.queryByText(/2026/)).toBeNull();
  });

  it("is a button that opens the activity", async () => {
    const onPress = jest.fn();
    await render(<MapPreviewCard activity={MAP_ACTIVITY} onPress={onPress} />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Open Swimming for kids" }),
    );

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
