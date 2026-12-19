import { assertEquals } from "jsr:@std/assert@1";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { RembgError } from "../_shared/rembg.ts";
import { IMAGE_MAX_BASE64_CHARS, IMAGE_MAX_BYTES } from "../_shared/photoInput.ts";
import { type BackgroundLogEvent, type Deps, handleRequest } from "../remove-photo-background/handler.ts";

const NOW = new Date("2026-12-10T10:00:00Z");
const PHOTO = new Uint8Array([1, 2, 3, 4, 5, 6]);
const PNG = new Uint8Array([137, 80, 78, 71]);
const BODY = { image: encodeBase64(PHOTO), mimeType: "image/jpeg" };

/** Fake session, rate limit and rembg: they record what they receive. */
class Fakes {
  limiterCalls: string[] = [];
  rembgCalls: { photo: Uint8Array; mimeType: string }[] = [];
  logs: BackgroundLogEvent[] = [];

  constructor(
    public options: {
      userId?: string | null;
      allowed?: boolean;
      enabled?: boolean;
      rembg?: () => Promise<Uint8Array>;
    } = {},
  ) {}

  deps(): Deps {
    return {
      getUserId: () => Promise.resolve(this.options.userId === undefined ? "user-1" : this.options.userId),
      limiter: {
        allow: (userId) => {
          this.limiterCalls.push(userId);
          return Promise.resolve(this.options.allowed ?? true);
        },
      },
      removeBackground: (photo, mimeType) => {
        this.rembgCalls.push({ photo, mimeType });
        return this.options.rembg?.() ?? Promise.resolve(PNG);
      },
      enabled: this.options.enabled ?? true,
      now: () => NOW,
      log: (event) => this.logs.push(event),
    };
  }
}

function post(body: string): Request {
  return new Request("http://localhost/remove-photo-background", { method: "POST", body });
}

async function call(fakes: Fakes, body: unknown = BODY) {
  const response = await handleRequest(post(JSON.stringify(body)), fakes.deps());
  return { status: response.status, body: await response.json() };
}

Deno.test("returns the photo without background as a PNG in base64", async () => {
  const fakes = new Fakes();
  const { status, body } = await call(fakes);

  assertEquals(status, 200);
  assertEquals(body, { status: "READY", image: encodeBase64(PNG), mimeType: "image/png" });
  assertEquals(fakes.rembgCalls, [{ photo: PHOTO, mimeType: "image/jpeg" }]);
  assertEquals(fakes.limiterCalls, ["user-1"]);
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready"]);
});

Deno.test("over the limit it does not call rembg", async () => {
  const fakes = new Fakes({ allowed: false });
  const { body } = await call(fakes);

  assertEquals(body, { status: "RATE_LIMITED" });
  assertEquals(fakes.rembgCalls.length, 0);
  assertEquals(fakes.logs.map((log) => log.outcome), ["rate_limited"]);
});

Deno.test("when it is turned off it does not call rembg nor count the limit", async () => {
  const fakes = new Fakes({ enabled: false });
  const { body } = await call(fakes);

  assertEquals(body, { status: "UNAVAILABLE" });
  assertEquals(fakes.rembgCalls.length, 0);
  assertEquals(fakes.limiterCalls.length, 0);
  assertEquals(fakes.logs.map((log) => log.outcome), ["disabled"]);
});

for (
  const [code, outcome] of [
    ["timeout", "timeout"],
    ["http", "rembg_error"],
    ["invalid_output", "invalid_output"],
  ] as const
) {
  Deno.test(`a rembg ${code} error is UNAVAILABLE`, async () => {
    const fakes = new Fakes({ rembg: () => Promise.reject(new RembgError(code, "fail")) });
    const { status, body } = await call(fakes);

    assertEquals(status, 200);
    assertEquals(body, { status: "UNAVAILABLE" });
    assertEquals(fakes.logs.map((log) => log.outcome), [outcome]);
  });
}

Deno.test("a result bigger than the bucket accepts is UNAVAILABLE", async () => {
  const fakes = new Fakes({ rembg: () => Promise.resolve(new Uint8Array(IMAGE_MAX_BYTES + 1)) });
  const { body } = await call(fakes);

  assertEquals(body, { status: "UNAVAILABLE" });
  assertEquals(fakes.logs.map((log) => log.outcome), ["too_large"]);
});

Deno.test("an unexpected error is a 500 without details", async () => {
  const fakes = new Fakes({ rembg: () => Promise.reject(new Error("secret detail")) });
  const { status, body } = await call(fakes);

  assertEquals(status, 500);
  assertEquals(body, { error: { code: "internal_error", message: "Unexpected error" } });
  assertEquals(fakes.logs.map((log) => log.outcome), ["error"]);
});

Deno.test("without a valid session it is a 401", async () => {
  const fakes = new Fakes({ userId: null });
  const { status, body } = await call(fakes);

  assertEquals(status, 401);
  assertEquals(body.error.code, "unauthorized");
  assertEquals(fakes.rembgCalls.length, 0);
});

for (
  const [name, body] of [
    ["an unknown format", { ...BODY, mimeType: "image/gif" }],
    ["an image that is not base64", { ...BODY, image: "not base64!" }],
    ["an image bigger than 5 MB", { ...BODY, image: "A".repeat(IMAGE_MAX_BASE64_CHARS + 4) }],
    ["a body that is not an object", [BODY]],
  ] as const
) {
  Deno.test(`rejects ${name} with a 400`, async () => {
    const fakes = new Fakes();
    const result = await call(fakes, body);

    assertEquals(result.status, 400);
    assertEquals(result.body.error.code, "invalid_request");
    assertEquals(fakes.rembgCalls.length, 0);
  });
}

Deno.test("rejects a body that is not JSON", async () => {
  const response = await handleRequest(post("{"), new Fakes().deps());
  assertEquals(response.status, 400);
});

Deno.test("answers the CORS preflight and only accepts POST", async () => {
  const deps = new Fakes().deps();
  const preflight = await handleRequest(new Request("http://localhost/x", { method: "OPTIONS" }), deps);
  const get = await handleRequest(new Request("http://localhost/x", { method: "GET" }), deps);

  assertEquals(preflight.status, 200);
  assertEquals(preflight.headers.get("Access-Control-Allow-Origin"), "*");
  assertEquals(preflight.headers.get("X-Content-Type-Options"), "nosniff");
  assertEquals(get.status, 405);
  assertEquals(get.headers.get("Content-Type"), "application/json");
  assertEquals(get.headers.get("Cache-Control"), "no-store");
  assertEquals(get.headers.get("X-Content-Type-Options"), "nosniff");
});
