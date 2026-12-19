import { assertEquals } from "jsr:@std/assert@1";
import { handleRequest } from "../join-family/handler.ts";

const TOKEN = "0123456789abcdef0123456789abcdef";

function request(query: string, method = "GET") {
  return new Request(`http://localhost/join-family${query}`, { method });
}

Deno.test("redirects to the join screen of the native app", () => {
  const res = handleRequest(request(`?token=${TOKEN}`), {
    appUrl: "afterbell://",
  });

  assertEquals(res.status, 302);
  assertEquals(res.headers.get("Location"), `afterbell://join-family/${TOKEN}`);
  assertEquals(res.headers.get("Cache-Control"), "no-store");
  assertEquals(res.headers.get("Referrer-Policy"), "no-referrer");
  assertEquals(res.headers.get("X-Content-Type-Options"), "nosniff");
});

Deno.test("redirects to Expo Go in development", () => {
  const res = handleRequest(request(`?token=${TOKEN}`), {
    appUrl: "exp://192.168.1.58:8081/--/",
  });

  assertEquals(res.status, 302);
  assertEquals(
    res.headers.get("Location"),
    `exp://192.168.1.58:8081/--/join-family/${TOKEN}`,
  );
});

for (const [name, query] of [
  ["no token", ""],
  ["an empty token", "?token="],
  ["a short token", "?token=abc"],
  ["uppercase letters", `?token=${TOKEN.toUpperCase()}`],
  ["a path in the token", `?token=${TOKEN}/../../settings`],
  ["another site", "?token=https://evil.example"],
]) {
  Deno.test(`rejects ${name}`, async () => {
    const res = handleRequest(request(query), { appUrl: "afterbell://" });

    assertEquals(res.status, 400);
    assertEquals(res.headers.get("Location"), null);
    assertEquals(res.headers.get("Cache-Control"), "no-store");
    assertEquals(res.headers.get("Referrer-Policy"), "no-referrer");
    assertEquals(res.headers.get("X-Content-Type-Options"), "nosniff");
    assertEquals(await res.text(), "This invitation link is not valid.");
  });
}

for (const [name, appUrl] of [
  ["missing", undefined],
  ["empty", ""],
  ["a website", "https://evil.example/"],
  ["another scheme", "javascript://"],
  ["Expo Go without its path", "exp://192.168.1.58:8081/"],
] as const) {
  Deno.test(`fails when APP_URL is ${name}`, async () => {
    const res = handleRequest(request(`?token=${TOKEN}`), { appUrl });

    assertEquals(res.status, 500);
    assertEquals(res.headers.get("Location"), null);
    assertEquals(await res.text(), "AfterBell could not be opened.");
  });
}

Deno.test("only answers GET", () => {
  const res = handleRequest(request(`?token=${TOKEN}`, "POST"), {
    appUrl: "afterbell://",
  });

  assertEquals(res.status, 405);
});
