import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { LlmError, type LlmMessage, type LlmResult } from "../_shared/llm.ts";
import type { ListingSuggestion } from "../_shared/listingFromPhoto.ts";
import {
  CACHE_TTL_MS,
  type CachedListing,
  cacheKey,
  type Deps,
  handleRequest,
  IMAGE_MAX_BASE64_CHARS,
  LISTING_TIMEOUT_MS,
  type ListingLogEvent,
} from "../generate-listing-from-photo/handler.ts";

const NOW = new Date("2026-12-07T10:00:00Z");
const IMAGE = "AAAABBBB";
const CATEGORIES = ["football", "music"];
const BODY = { image: IMAGE, mimeType: "image/jpeg", locale: "ca" };
const LISTING: ListingSuggestion = {
  title: "Botes de futbol",
  description: "Botes negres amb tacs.",
  type: "footwear",
  category: "football",
};

function llmAnswer(content: string): LlmResult {
  return { content, promptTokens: 1, completionTokens: 1, latencyMs: 1 };
}

/** Fake database, cache, rate limit and LLM: they record what they receive. */
class Fakes {
  cache = new Map<string, CachedListing>();
  cacheWrites: { key: string; expiresAt: Date }[] = [];
  limiterCalls: string[] = [];
  llmCalls: { messages: LlmMessage[]; timeoutMs: number }[] = [];
  logs: ListingLogEvent[] = [];

  constructor(
    public options: {
      userId?: string | null;
      allowed?: boolean;
      enabled?: boolean;
      llm?: () => Promise<LlmResult>;
      cacheWriteFails?: boolean;
    } = {},
  ) {}

  deps(): Deps {
    return {
      repo: {
        getUserId: () => Promise.resolve(this.options.userId === undefined ? "user-1" : this.options.userId),
        getCategories: () => Promise.resolve(CATEGORIES),
      },
      cache: {
        get: (key) => Promise.resolve(this.cache.get(key) ?? null),
        set: (key, value, expiresAt) => {
          if (this.options.cacheWriteFails) return Promise.reject(new Error("cache down"));
          this.cache.set(key, value);
          this.cacheWrites.push({ key, expiresAt });
          return Promise.resolve();
        },
      },
      limiter: {
        allow: (userId) => {
          this.limiterCalls.push(userId);
          return Promise.resolve(this.options.allowed ?? true);
        },
      },
      llm: (messages, timeoutMs) => {
        this.llmCalls.push({ messages, timeoutMs });
        return this.options.llm?.() ??
          Promise.resolve(llmAnswer(JSON.stringify({ recognised: true, ...LISTING })));
      },
      enabled: this.options.enabled ?? true,
      now: () => NOW,
      log: (event) => this.logs.push(event),
    };
  }
}

function post(body: string): Request {
  return new Request("http://localhost/generate-listing-from-photo", { method: "POST", body });
}

async function call(fakes: Fakes, body: unknown = BODY) {
  const response = await handleRequest(post(JSON.stringify(body)), fakes.deps());
  return { status: response.status, body: await response.json() };
}

Deno.test("returns the listing of a recognised photo and caches it", async () => {
  const fakes = new Fakes();
  const { status, body } = await call(fakes);

  assertEquals(status, 200);
  assertEquals(body, { status: "READY", listing: LISTING });
  assertEquals(fakes.llmCalls[0].timeoutMs, LISTING_TIMEOUT_MS);
  assertEquals(fakes.limiterCalls, ["user-1"]);
  assertEquals(fakes.cacheWrites[0].expiresAt.getTime(), NOW.getTime() + CACHE_TTL_MS);
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready"]);
});

Deno.test("sends the photo as a data URL, in the language of the app", async () => {
  const fakes = new Fakes();
  await call(fakes);

  const [system, user] = fakes.llmCalls[0].messages;
  assert(typeof system.content === "string" && system.content.includes("Catalan"));
  assertEquals(user.content[1], {
    type: "image_url",
    image_url: { url: `data:image/jpeg;base64,${IMAGE}` },
  });
});

Deno.test("the same photo is answered from the cache, without the LLM or the limit", async () => {
  const fakes = new Fakes();
  await call(fakes);
  const { body } = await call(fakes);

  assertEquals(body, { status: "READY", listing: LISTING });
  assertEquals(fakes.llmCalls.length, 1);
  assertEquals(fakes.limiterCalls.length, 1);
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready", "cache_hit"]);
});

Deno.test("a photo without a clear item is NOT_RECOGNISED, and cached too", async () => {
  const fakes = new Fakes({ llm: () => Promise.resolve(llmAnswer('{"recognised": false}')) });
  const first = await call(fakes);
  const second = await call(fakes);

  assertEquals(first.body, { status: "NOT_RECOGNISED" });
  assertEquals(second.body, { status: "NOT_RECOGNISED" });
  assertEquals(fakes.llmCalls.length, 1);
  assertEquals(fakes.logs.map((log) => log.outcome), ["not_recognised", "cache_hit"]);
});

Deno.test("over the limit it does not call the LLM", async () => {
  const fakes = new Fakes({ allowed: false });
  const { body } = await call(fakes);

  assertEquals(body, { status: "RATE_LIMITED" });
  assertEquals(fakes.llmCalls.length, 0);
});

Deno.test("when it is turned off it does not call the LLM nor count the limit", async () => {
  const fakes = new Fakes({ enabled: false });
  const { body } = await call(fakes);

  assertEquals(body, { status: "UNAVAILABLE" });
  assertEquals(fakes.llmCalls.length, 0);
  assertEquals(fakes.limiterCalls.length, 0);
  assertEquals(fakes.logs.map((log) => log.outcome), ["disabled"]);
});

Deno.test("a timeout, an LLM error or an invalid answer are UNAVAILABLE and not cached", async () => {
  const cases: [() => Promise<LlmResult>, ListingLogEvent["outcome"]][] = [
    [() => Promise.reject(new LlmError("timeout", "LLM timed out")), "timeout"],
    [() => Promise.reject(new LlmError("http", "LLM returned HTTP 500")), "llm_error"],
    [() => Promise.resolve(llmAnswer("not json")), "invalid_output"],
  ];
  for (const [llm, outcome] of cases) {
    const fakes = new Fakes({ llm });
    const { body } = await call(fakes);

    assertEquals(body, { status: "UNAVAILABLE" });
    assertEquals(fakes.cacheWrites.length, 0);
    assertEquals(fakes.logs.map((log) => log.outcome), [outcome]);
  }
});

Deno.test("an answer that cannot be cached is still returned", async () => {
  const fakes = new Fakes({ cacheWriteFails: true });
  const { body } = await call(fakes);

  assertEquals(body, { status: "READY", listing: LISTING });
});

Deno.test("without a session it answers 401", async () => {
  const fakes = new Fakes({ userId: null });
  const { status, body } = await call(fakes);

  assertEquals(status, 401);
  assertEquals(body.error.code, "unauthorized");
  assertEquals(fakes.llmCalls.length, 0);
});

Deno.test("rejects invalid requests with 400", async () => {
  const invalid = [
    { ...BODY, mimeType: "image/gif" },
    { ...BODY, image: "not base64!" },
    { ...BODY, image: "" },
    { ...BODY, image: "A".repeat(IMAGE_MAX_BASE64_CHARS + 4) },
    { ...BODY, locale: "fr" },
    [],
  ];
  for (const body of invalid) {
    const fakes = new Fakes();
    const result = await call(fakes, body);
    assertEquals(result.status, 400);
    assertEquals(result.body.error.code, "invalid_request");
  }
  const notJson = await handleRequest(post("{"), new Fakes().deps());
  assertEquals(notJson.status, 400);
  await notJson.body?.cancel();
});

Deno.test("answers the CORS preflight and only accepts POST", async () => {
  const fakes = new Fakes();
  const options = await handleRequest(new Request("http://localhost", { method: "OPTIONS" }), fakes.deps());
  assertEquals(options.status, 200);
  await options.body?.cancel();

  const get = await handleRequest(new Request("http://localhost"), fakes.deps());
  assertEquals(get.status, 405);
  await get.body?.cancel();
});

Deno.test("the cache key changes with the photo and the language", async () => {
  const request = { image: IMAGE, mimeType: "image/jpeg" as const, locale: "ca" as const };
  const key = await cacheKey(request, CATEGORIES);

  assertEquals(await cacheKey(request, [...CATEGORIES].reverse()), key);
  assertNotEquals(await cacheKey({ ...request, image: "CCCCDDDD" }, CATEGORIES), key);
  assertNotEquals(await cacheKey({ ...request, locale: "es" }, CATEGORIES), key);
  const categories = ["music", "art", "music", "football"];
  assertEquals(
    await cacheKey(request, categories),
    await cacheKey(request, [...categories].reverse()),
  );
});
