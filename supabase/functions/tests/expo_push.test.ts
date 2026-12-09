import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { EXPO_PUSH_URL, type ExpoMessage, sendExpoPush } from "../_shared/expoPush.ts";
 
function message(index: number): ExpoMessage {
  return { to: `ExponentPushToken[${index}]`, title: "New tennis", body: "In Lleida.", data: { activityId: "a1" } };
}
 
/** Fake Expo: records each request and answers with the given tickets. */
function fakeExpo(answer: (batch: unknown[]) => Response) {
  const requests: { url: string; headers: Headers; batch: Record<string, unknown>[] }[] = [];
  const fetchFn = ((url: string, init: RequestInit) => {
    const batch = JSON.parse(init.body as string);
    requests.push({ url, headers: new Headers(init.headers), batch });
    return Promise.resolve(answer(batch));
  }) as typeof fetch;
  return { requests, fetchFn };
}
 
const allOk = (batch: unknown[]) => Response.json({ data: batch.map(() => ({ status: "ok", id: "ticket" })) });
 
Deno.test("sends the messages in batches of 100 to the Android channel", async () => {
  const expo = fakeExpo(allOk);
  const messages = Array.from({ length: 150 }, (_, index) => message(index));
 
  const invalid = await sendExpoPush(messages, null, expo.fetchFn);
 
  assertEquals(invalid, []);
  assertEquals(expo.requests.map((request) => request.batch.length), [100, 50]);
  assertEquals(expo.requests[0].url, EXPO_PUSH_URL);
  assertEquals(expo.requests[0].batch[0], { ...message(0), sound: "default", channelId: "default" });
  assertEquals(expo.requests[0].headers.get("Authorization"), null);
});
 
Deno.test("sends the access token when there is one", async () => {
  const expo = fakeExpo(allOk);
 
  await sendExpoPush([message(0)], "secret", expo.fetchFn);
 
  assertEquals(expo.requests[0].headers.get("Authorization"), "Bearer secret");
});
 
Deno.test("returns the tokens of uninstalled apps", async () => {
  const expo = fakeExpo(() =>
    Response.json({
      data: [
        { status: "ok" },
        { status: "error", details: { error: "DeviceNotRegistered" } },
        { status: "error", details: { error: "MessageRateExceeded" } },
      ],
    })
  );
 
  const invalid = await sendExpoPush([message(0), message(1), message(2)], null, expo.fetchFn);
 
  assertEquals(invalid, ["ExponentPushToken[1]"]);
});
 
Deno.test("fails when Expo answers with an error", async () => {
  const expo = fakeExpo(() => new Response("down", { status: 503 }));
 
  await assertRejects(() => sendExpoPush([message(0)], null, expo.fetchFn), Error, "HTTP 503");
});
 