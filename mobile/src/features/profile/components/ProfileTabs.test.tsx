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
      enrolments={<Text>Enrolments content</Text>}
    />,
  );
  return onSelect;
}

const CONTENTS = {
  favourites: "Favourites content",
  requests: "Requests content",
  enrolments: "Enrolments content",
} as const;

describe("ProfileTabs", () => {
  it.each([
    ["favourites", "Favourites"],
    ["requests", "Requests"],
    ["enrolments", "Enrolments"],
  ] as const)("shows the %s when they are selected", async (tab, label) => {
    await renderTabs(tab);

    expect(
      screen.getByRole("radio", { name: label, checked: true }),
    ).toBeOnTheScreen();
    expect(screen.getByText(CONTENTS[tab])).toBeOnTheScreen();
    for (const other of Object.values(CONTENTS)) {
      if (other !== CONTENTS[tab]) {
        expect(screen.queryByText(other)).not.toBeOnTheScreen();
      }
    }
  });

  it.each([
    ["favourites", "Requests", "requests"],
    ["requests", "Enrolments", "enrolments"],
    ["enrolments", "Favourites", "favourites"],
  ] as const)(
    "asks for another tab when it is pressed (from %s)",
    async (selected, label, expected) => {
      const onSelect = await renderTabs(selected);

      await fireEvent.press(screen.getByRole("radio", { name: label }));

      expect(onSelect).toHaveBeenCalledWith(expected);
    },
  );
});
