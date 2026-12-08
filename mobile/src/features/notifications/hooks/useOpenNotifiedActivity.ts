import { router } from "expo-router";
import {
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  type NotificationResponse,
  useLastNotificationResponse,
} from "expo-notifications";
import { useEffect } from "react";

/** Activity that a tapped notification points to (#161), or null. */
export function activityIdFromResponse(
  response: NotificationResponse | null | undefined,
): string | null {
  if (response?.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return null;
  const id: unknown = response.notification.request.content.data?.activityId;
  return typeof id === "string" && id !== "" ? id : null;
}

// Opens the activity of a tapped notification of notify-new-activity (#160),
// also when the tap opened the app. The response is cleared so that it does
// not open again the next time this screen mounts.
export function useOpenNotifiedActivity(): void {
  const response = useLastNotificationResponse();

  useEffect(() => {
    const id = activityIdFromResponse(response);
    if (!id) return;
    clearLastNotificationResponse();
    router.push({ pathname: "/activities/[id]", params: { id } });
  }, [response]);
}