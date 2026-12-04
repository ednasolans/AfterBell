// Sends push notifications with the Expo push service (#160).
// https://docs.expo.dev/push-notifications/sending-notifications/
// Expo accepts up to 100 messages per request. The answer has one ticket per
// message, in the same order; "DeviceNotRegistered" means the app was
// uninstalled and the token will never work again.
 
export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
export const EXPO_MAX_MESSAGES = 100;
const TIMEOUT_MS = 10_000;
 
export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
}
 
interface Ticket {
  status?: string;
  details?: { error?: string };
}
 
/** Sends every message and returns the tokens that no longer exist. */
export async function sendExpoPush(
  messages: ExpoMessage[],
  accessToken: string | null,
  fetchFn: typeof fetch = fetch, // replaced by a fake in tests
): Promise<string[]> {
  const invalid: string[] = [];
  for (let start = 0; start < messages.length; start += EXPO_MAX_MESSAGES) {
    const batch = messages.slice(start, start + EXPO_MAX_MESSAGES);
    const response = await fetchFn(EXPO_PUSH_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      // channelId: the Android channel created by the app (lib/notifications.ts)
      body: JSON.stringify(batch.map((message) => ({ ...message, sound: "default", channelId: "default" }))),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Expo push returned HTTP ${response.status}`);
    }
    const tickets = ((await response.json())?.data ?? []) as Ticket[];
    tickets.forEach((ticket, index) => {
      if (ticket?.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
        invalid.push(batch[index].to);
      }
    });
  }
  return invalid;
}
 