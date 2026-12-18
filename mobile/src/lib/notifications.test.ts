import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import {
  getGrantedPushToken,
  registerForPushNotifications,
} from "./notifications";


jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: "project-1" } } } },
}));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
}));

const mocked = jest.mocked(Notifications);
const device = Device as { isDevice: boolean };
const config = Constants as unknown as {
  expoConfig: { extra: { eas: { projectId?: string } } };
};

beforeEach(() => {
  jest.clearAllMocks();
  device.isDevice = true;
  config.expoConfig.extra.eas.projectId = "project-1";
  mocked.getExpoPushTokenAsync.mockResolvedValue({
    type: "expo",
    data: "ExponentPushToken[abc]",
  });
});

function permission(granted: boolean, canAskAgain = true) {
  return {
    granted,
    canAskAgain,
  } as Notifications.NotificationPermissionsStatus;
}

it("returns the token when permission was already granted", async () => {
  mocked.getPermissionsAsync.mockResolvedValue(permission(true));

  await expect(registerForPushNotifications()).resolves.toEqual({
    status: "granted",
    token: "ExponentPushToken[abc]",
  });
  expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(mocked.getExpoPushTokenAsync).toHaveBeenCalledWith({
    projectId: "project-1",
  });
});

it("asks for permission and returns the token when the user accepts", async () => {
  mocked.getPermissionsAsync.mockResolvedValue(permission(false));
  mocked.requestPermissionsAsync.mockResolvedValue(permission(true));

  await expect(registerForPushNotifications()).resolves.toEqual({
    status: "granted",
    token: "ExponentPushToken[abc]",
  });
});

it("returns denied when the user refuses", async () => {
  mocked.getPermissionsAsync.mockResolvedValue(permission(false));
  mocked.requestPermissionsAsync.mockResolvedValue(permission(false));

  await expect(registerForPushNotifications()).resolves.toEqual({
    status: "denied",
  });
  expect(mocked.getExpoPushTokenAsync).not.toHaveBeenCalled();
});

it("does not ask again when the system no longer allows it", async () => {
  mocked.getPermissionsAsync.mockResolvedValue(permission(false, false));

  await expect(registerForPushNotifications()).resolves.toEqual({
    status: "denied",
  });
  expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
});

it("returns unsupported on an emulator", async () => {
  device.isDevice = false;

  await expect(registerForPushNotifications()).resolves.toEqual({
    status: "unsupported",
  });
  expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
});

it("keeps native notification calls off the web", async () => {
  const platform = jest.replaceProperty(Platform, "OS", "web");
  try {
    await expect(registerForPushNotifications()).resolves.toEqual({
      status: "unsupported",
    });
    await expect(getGrantedPushToken()).resolves.toBeNull();
    expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
  } finally {
    platform.restore();
  }
});

it("fails clearly when the EAS project id is missing", async () => {
  mocked.getPermissionsAsync.mockResolvedValue(permission(true));
  delete config.expoConfig.extra.eas.projectId;

  await expect(registerForPushNotifications()).rejects.toThrow("eas init");
});


describe("getGrantedPushToken", () => {
  it("returns the token when permission is granted", async () => {
    mocked.getPermissionsAsync.mockResolvedValue(permission(true));

    await expect(getGrantedPushToken()).resolves.toBe("ExponentPushToken[abc]");
  });

  it("returns null without permission and does not ask for it", async () => {
    mocked.getPermissionsAsync.mockResolvedValue(permission(false));

    await expect(getGrantedPushToken()).resolves.toBeNull();
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(mocked.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it("returns null on an emulator", async () => {
    device.isDevice = false;

    await expect(getGrantedPushToken()).resolves.toBeNull();
    expect(mocked.getPermissionsAsync).not.toHaveBeenCalled();
  });
});
