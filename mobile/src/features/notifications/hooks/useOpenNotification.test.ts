import { renderHook } from "@testing-library/react-native";
import { router } from "expo-router";
import {
  clearLastNotificationResponse,
  type NotificationResponse,
  useLastNotificationResponse,
} from "expo-notifications";

import {
  activityIdFromResponse,
  isEnrolmentAcceptedResponse,
  useOpenNotification,
} from "./useOpenNotification";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
}));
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

describe("isEnrolmentAcceptedResponse", () => {
  it("is true for a tapped push of an accepted request", () => {
    expect(
      isEnrolmentAcceptedResponse(
        tap({ type: "enrolment_accepted", requestId: "r1" }),
      ),
    ).toBe(true);
  });

  it.each([
    ["no tap yet", null],
    ["another action", tap({ type: "enrolment_accepted" }, "dismiss")],
    ["a new activity", tap({ activityId: "a1" })],
  ])("is false with %s", (_case, response) => {
    expect(isEnrolmentAcceptedResponse(response)).toBe(false);
  });
});

describe("useOpenNotification", () => {
  it("opens the activity and clears the response", async () => {
    jest
      .mocked(useLastNotificationResponse)
      .mockReturnValue(tap({ activityId: "a1" }));

    await renderHook(() => useOpenNotification());

    expect(clearLastNotificationResponse).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/activities/[id]",
      params: { id: "a1" },
    });
  });

  it("does nothing without a tapped notification", async () => {
    jest.mocked(useLastNotificationResponse).mockReturnValue(null);

    await renderHook(() => useOpenNotification());

    expect(router.push).not.toHaveBeenCalled();
    expect(clearLastNotificationResponse).not.toHaveBeenCalled();
  });

  it("opens the Enrolments tab for an accepted request", async () => {
    jest
      .mocked(useLastNotificationResponse)
      .mockReturnValue(tap({ type: "enrolment_accepted", requestId: "r1" }));

    await renderHook(() => useOpenNotification());

    expect(clearLastNotificationResponse).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith({
      pathname: "/profile",
      params: { tab: "enrolments" },
    });
    expect(router.push).not.toHaveBeenCalled();
  });
});
