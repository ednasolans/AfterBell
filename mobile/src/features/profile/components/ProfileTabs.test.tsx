import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { NOTIFICATION_DOT_TEST_ID } from "@/components/NotificationDot";

import { type ProfileTab } from "../profileTabs";
import { ProfileTabs } from "./ProfileTabs";

async function renderTabs(selected: ProfileTab, enrolmentsDot?: boolean) {
  const onSelect = jest.fn();
  await render(
    <ProfileTabs
      selected={selected}
      onSelect={onSelect}
      favourites={<Text>Favourites content</Text>}
      requests={<Text>Requests content</Text>}
      enrolments={<Text>Enrolments content</Text>}
      enrolmentsDot={enrolmentsDot}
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

  it("shows a dot on Enrolments when there are new ones", async () => {
    await renderTabs("favourites", true);

    expect(
      screen.getByRole("radio", { name: "Enrolments, New enrolments" }),
    ).toBeOnTheScreen();
    expect(screen.getByTestId(NOTIFICATION_DOT_TEST_ID)).toBeOnTheScreen();
  });

  it("shows no dot when every enrolment was seen", async () => {
    await renderTabs("favourites");

    expect(screen.queryByTestId(NOTIFICATION_DOT_TEST_ID)).toBeNull();
  });
});
