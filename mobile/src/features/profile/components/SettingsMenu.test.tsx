import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { SettingsMenu } from "./SettingsMenu";

// LogoutButton has its own tests and talks to Supabase
jest.mock("@/components/LogoutButton", () => ({
  __esModule: true,
  default: () => {
    const { Text: MockText } = jest.requireActual("react-native");
    return <MockText>Log out</MockText>;
  },
}));

async function renderMenu() {
  const onOpenFamilyProfiles = jest.fn();
  await render(
    <SettingsMenu
      onOpenFamilyProfiles={onOpenFamilyProfiles}
      settings={<Text>Some preference</Text>}
    />,
  );
  return { onOpenFamilyProfiles };
}

describe("SettingsMenu", () => {
  it("opens the family profiles when the row is pressed", async () => {
    const { onOpenFamilyProfiles } = await renderMenu();

    await fireEvent.press(
      screen.getByRole("button", { name: "Family profiles" }),
    );

    expect(onOpenFamilyProfiles).toHaveBeenCalledTimes(1);
  });

  it("shows the settings it receives and the log out button", async () => {
    await renderMenu();

    expect(screen.getByText("Some preference")).toBeOnTheScreen();
    expect(screen.getByText("Log out")).toBeOnTheScreen();
  });

  it("does not offer the favourites or the requests", async () => {
    await renderMenu();

    expect(
      screen.queryByRole("button", { name: "Favourites" }),
    ).not.toBeOnTheScreen();
    expect(
      screen.queryByRole("button", { name: "My requests" }),
    ).not.toBeOnTheScreen();
  });
});
