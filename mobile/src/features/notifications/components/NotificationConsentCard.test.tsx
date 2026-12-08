import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { useNotificationConsent } from "../hooks/useNotificationConsent";
import { NotificationConsentCard } from "./NotificationConsentCard";

jest.mock("../hooks/useNotificationConsent", () => ({
  useNotificationConsent: jest.fn(),
}));

type Consent = ReturnType<typeof useNotificationConsent>;

const setEnabled = jest.fn();

function mockConsent(overrides: Partial<Consent> = {}) {
  jest.mocked(useNotificationConsent).mockReturnValue({
    enabled: false,
    isLoading: false,
    isSaving: false,
    result: undefined,
    error: null,
    setEnabled,
    ...overrides,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("NotificationConsentCard", () => {
  it("explains the notifications and starts off", async () => {
    mockConsent();
    await render(<NotificationConsentCard />);

    expect(screen.getByText(/At most one a day/)).toBeOnTheScreen();
    expect(screen.getByRole("switch", { name: "Notifications" })).not.toBeChecked();
  });

  it("turns notifications on when the switch is pressed", async () => {
    mockConsent();
    await render(<NotificationConsentCard />);

    await fireEvent(
      screen.getByRole("switch", { name: "Notifications" }),
      "valueChange",
      true,
    );

    expect(setEnabled).toHaveBeenCalledWith(true);
  });

  it("shows the switch on when they are enabled", async () => {
    mockConsent({ enabled: true });
    await render(<NotificationConsentCard />);

    expect(screen.getByRole("switch", { name: "Notifications" })).toBeChecked();
  });

  it("hides the switch while it loads", async () => {
    mockConsent({ isLoading: true });
    await render(<NotificationConsentCard />);

    expect(screen.queryByRole("switch")).not.toBeOnTheScreen();
  });

  it("links to the phone settings when the permission is denied", async () => {
    const openSettings = jest
      .spyOn(Linking, "openSettings")
      .mockResolvedValue(undefined);
    mockConsent({ result: "denied" });
    await render(<NotificationConsentCard />);

    expect(screen.getByText(/Turn them on in the phone settings/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Open settings" }));

    expect(openSettings).toHaveBeenCalled();
  });

  it("says when the device cannot receive notifications", async () => {
    mockConsent({ result: "unsupported" });
    await render(<NotificationConsentCard />);

    expect(
      screen.getByText("This device cannot receive notifications."),
    ).toBeOnTheScreen();
  });

  it("says when the preference could not be saved", async () => {
    mockConsent({ error: new Error("boom") });
    await render(<NotificationConsentCard />);

    expect(
      screen.getByText("The preference could not be saved. Try again."),
    ).toBeOnTheScreen();
  });
});