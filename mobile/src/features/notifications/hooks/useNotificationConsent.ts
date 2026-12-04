import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Platform } from "react-native";

import {
  getGrantedPushToken,
  registerForPushNotifications,
} from "@/lib/notifications";

import {
  hasPushToken,
  registerPushToken,
  removePushToken,
} from "../api/pushTokens";

export const notificationConsentKey = ["notifications", "consent"] as const;

export type ConsentResult = "enabled" | "disabled" | "denied" | "unsupported";

// Notifications are on when this device's token is saved (#162). Nothing is
// sent without it: notify-new-activity only reads push_tokens.
async function isEnabled(): Promise<boolean> {
  const token = await getGrantedPushToken();
  return token ? hasPushToken(token) : false;
}

async function enable(): Promise<ConsentResult> {
  const registration = await registerForPushNotifications();
  if (registration.status !== "granted") {
    return registration.status;
  }
  const platform = Platform.OS === "ios" ? "ios" : "android";
  await registerPushToken(registration.token, platform);
  return "enabled";
}

async function disable(): Promise<ConsentResult> {
  const token = await getGrantedPushToken();
  if (token) {
    await removePushToken(token);
  }
  return "disabled";
}

export function useNotificationConsent() {
  const queryClient = useQueryClient();

  const consent = useQuery({
    queryKey: notificationConsentKey,
    queryFn: isEnabled,
  });

  const change = useMutation({
    mutationFn: (enabled: boolean) => (enabled ? enable() : disable()),
    onSuccess: (result) => {
      queryClient.setQueryData(notificationConsentKey, result === "enabled");
    },
  });

  return {
    enabled: consent.data ?? false,
    isLoading: consent.isPending,
    isSaving: change.isPending,
    result: change.data,
    error: consent.error ?? change.error,
    setEnabled: change.mutate,
  };
}