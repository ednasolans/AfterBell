import { router } from "expo-router";
import {
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  type NotificationResponse,
  useLastNotificationResponse,
} from "expo-notifications";
import { useEffect } from "react";

type TappedResponse = NotificationResponse | null | undefined;

function tappedData(response: TappedResponse): Record<string, unknown> | null {
  if (response?.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return null;
  return response.notification.request.content.data ?? null;
}

/** Activity that a tapped notification points to (#161), or null. */
export function activityIdFromResponse(
  response: TappedResponse,
): string | null {
  const id = tappedData(response)?.activityId;
  return typeof id === "string" && id !== "" ? id : null;
}

/** Whether a tapped notification says a request was accepted (#260). */
export function isEnrolmentAcceptedResponse(response: TappedResponse): boolean {
  return tappedData(response)?.type === "enrolment_accepted";
}

// Opens what a tapped notification is about, also when the tap opened the
// app: the activity of notify-new-activity (#160), or the Enrolments tab of
// the profile for notify-enrolment-accepted (#260). The response is cleared so
// that it does not open again the next time this screen mounts.
export function useOpenNotification(): void {
  const response = useLastNotificationResponse();

  useEffect(() => {
    if (isEnrolmentAcceptedResponse(response)) {
      clearLastNotificationResponse();
      router.navigate({ pathname: "/profile", params: { tab: "enrolments" } });
      return;
    }
    const id = activityIdFromResponse(response);
    if (!id) return;
    clearLastNotificationResponse();
    router.push({ pathname: "/activities/[id]", params: { id } });
  }, [response]);
}
