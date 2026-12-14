import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { type ProfileTab } from "../profileTabs";
import { ProfileTabs } from "./ProfileTabs";

async function renderTabs(selected: ProfileTab) {
  const onSelect = jest.fn();
  await render(
    <ProfileTabs
      selected={selected}
      onSelect={onSelect}
      favourites={<Text>Favourites content</Text>}
      requests={<Text>Requests content</Text>}
    />,
  );
  return onSelect;
}

describe("ProfileTabs", () => {
  it("shows the favourites when they are selected", async () => {
    await renderTabs("favourites");

    expect(
      screen.getByRole("radio", { name: "Favourites", checked: true }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Favourites content")).toBeOnTheScreen();
    expect(screen.queryByText("Requests content")).not.toBeOnTheScreen();
  });

  it("shows the requests when they are selected", async () => {
    await renderTabs("requests");

    expect(
      screen.getByRole("radio", { name: "My requests", checked: true }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Requests content")).toBeOnTheScreen();
    expect(screen.queryByText("Favourites content")).not.toBeOnTheScreen();
  });

  it.each([
    ["favourites", "My requests", "requests"],
    ["requests", "Favourites", "favourites"],
  ] as const)(
    "asks for the other tab when it is pressed (from %s)",
    async (selected, label, expected) => {
      const onSelect = await renderTabs(selected);

      await fireEvent.press(screen.getByRole("radio", { name: label }));

      expect(onSelect).toHaveBeenCalledWith(expected);
    },
  );
});
