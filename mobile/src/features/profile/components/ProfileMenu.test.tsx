import { fireEvent, render, screen } from "@testing-library/react-native";

import { ProfileMenu } from "./ProfileMenu";

// LogoutButton has its own tests and talks to Supabase
jest.mock("@/components/LogoutButton", () => ({
  __esModule: true,
  default: () => {
    const { Text: MockText } = jest.requireActual("react-native");
    return <MockText>Log out</MockText>;
  },
}));

async function renderMenu() {
  const handlers = {
    onOpenFamilyProfiles: jest.fn(),
    onOpenFavourites: jest.fn(),
    onOpenRequests: jest.fn(),
  };
  await render(<ProfileMenu {...handlers} />);
  return handlers;
}

describe("ProfileMenu", () => {
  it.each([
    ["Family profiles", "onOpenFamilyProfiles"],
    ["Favourites", "onOpenFavourites"],
    ["My requests", "onOpenRequests"],
  ] as const)("opens %s when it is pressed", async (label, handler) => {
    const handlers = await renderMenu();

    await fireEvent.press(screen.getByRole("button", { name: label }));

    expect(handlers[handler]).toHaveBeenCalledTimes(1);
  });

  it("shows the log out button", async () => {
    await renderMenu();

    expect(screen.getByText("Log out")).toBeOnTheScreen();
  });
});
