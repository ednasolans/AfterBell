// Push notification registration (#157).
// The token identifies this device in the Expo push service. It is only
// requested after the user agrees (consent screen, #162).

import Constants from "expo-constants";
import * as Device from "expo-device";
import {
  AndroidImportance,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  setNotificationChannelAsync,
} from "expo-notifications";
import { Platform } from "react-native";

export const ANDROID_CHANNEL_ID = "default";

export type PushRegistration =
  | { status: "granted"; token: string }
  | { status: "denied" }
  | { status: "unsupported" };

function getProjectId(): string {
  const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof projectId !== "string" || projectId === "") {
    throw new Error(
      "Missing extra.eas.projectId in app.json (run `eas init`).",
    );
  }
  return projectId;
}

async function ensurePermission(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await requestPermissionsAsync();
  return requested.granted;
}

/** Asks for permission and returns the Expo push token of this device. */
export async function registerForPushNotifications(): Promise<PushRegistration> {
  if (Platform.OS === "web" || !Device.isDevice) {
    return { status: "unsupported" };
  }

  // Android 13+ only shows the permission dialog once a channel exists.
  if (Platform.OS === "android") {
    await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "AfterBell",
      importance: AndroidImportance.DEFAULT,
    });
  }

  if (!(await ensurePermission())) return { status: "denied" };

  const { data } = await getExpoPushTokenAsync({ projectId: getProjectId() });
  return { status: "granted", token: data };
}

/**
 * Push token of this device if the user already granted permission, without
 * asking again. Null on web, on emulators, or without permission.
 */
export async function getGrantedPushToken(): Promise<string | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;
  const current = await getPermissionsAsync();
  if (!current.granted) return null;
  const { data } = await getExpoPushTokenAsync({ projectId: getProjectId() });
  return data;
}
