import { renderHook } from "@testing-library/react-native";
import { router } from "expo-router";
import {
  clearLastNotificationResponse,
  type NotificationResponse,
  useLastNotificationResponse,
} from "expo-notifications";

import {
  activityIdFromResponse,
  useOpenNotifiedActivity,
} from "./useOpenNotifiedActivity";

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-notifications", () => ({
  DEFAULT_ACTION_IDENTIFIER: "default",
  useLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
}));

function tap(
  data: Record<string, unknown>,
  actionIdentifier = "default",
): NotificationResponse {
  return {
    actionIdentifier,
    notification: { request: { content: { data } } },
  } as unknown as NotificationResponse;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("activityIdFromResponse", () => {
  it("returns the activity of a tapped notification", () => {
    expect(activityIdFromResponse(tap({ activityId: "a1" }))).toBe("a1");
  });

  it.each([
    ["no response", undefined],
    ["no tap yet", null],
    ["another action", tap({ activityId: "a1" }, "dismiss")],
    ["no activity", tap({})],
    ["an activity that is not text", tap({ activityId: 7 })],
  ])("returns null with %s", (_case, response) => {
    expect(activityIdFromResponse(response)).toBeNull();
  });
});

describe("useOpenNotifiedActivity", () => {
  it("opens the activity and clears the response", async () => {
    jest
      .mocked(useLastNotificationResponse)
      .mockReturnValue(tap({ activityId: "a1" }));

    await renderHook(() => useOpenNotifiedActivity());

    expect(clearLastNotificationResponse).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/activities/[id]",
      params: { id: "a1" },
    });
  });

  it("does nothing without a tapped notification", async () => {
    jest.mocked(useLastNotificationResponse).mockReturnValue(null);

    await renderHook(() => useOpenNotifiedActivity());

    expect(router.push).not.toHaveBeenCalled();
    expect(clearLastNotificationResponse).not.toHaveBeenCalled();
  });
});