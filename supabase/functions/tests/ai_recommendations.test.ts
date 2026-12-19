import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  AI_TIMEOUT_MS,
  type AiRecommendationsLogEvent,
  CACHE_TTL_MS,
  type CachedRecommendations,
  type Deps,
  handleRequest,
  HttpError,
} from "../ai-recommendations/handler.ts";
import { AI_CANDIDATES, type FamilySignals } from "../_shared/aiRecommendations.ts";
import { LlmError, type LlmResult } from "../_shared/llm.ts";
import type { RecommendationRow, RecommendOutcome } from "../_shared/recommendationCandidates.ts";
import type { ChatMessage } from "../_shared/prompts.ts";

const NOW = new Date("2027-06-15T10:00:00Z");
const PROFILE = "11111111-1111-4111-8111-111111111111";
const ANA = { id: PROFILE, first_name: "Ana" };

function activityId(n: number): string {
  return `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, "0")}`;
}

function row(n: number): RecommendationRow {
  return { activity_id: activityId(n), matched_profiles: [ANA], matched_count: 1, distance_meters: n * 100, schedule_conflict: false };
}

const SIGNALS: FamilySignals = {
  profiles: [{ id: PROFILE, ageRange: "7-9", interests: ["music"] }],
  searchedCategories: ["swimming"],
  favourites: [],
  enrolments: [],
};

const REASON = "Matches their interest in music";

/** The answer of the LLM for these candidates, in this order. */
function answer(refs: number[]): LlmResult {
  const recommendations = refs.map((n) => ({ ref: `c${n}`, reason: REASON }));
  return { content: JSON.stringify({ recommendations }), promptTokens: 0, completionTokens: 0, latencyMs: 1 };
}

/** Fake database, cache, limiter and LLM: records what they receive. */
class Fakes {
  recommendCalls: { limit: number; profileId: string | null }[] = [];
  signalCalls = 0;
  fetchedIds: string[][] = [];
  cache = new Map<string, CachedRecommendations>();
  cacheWrites: { key: string; userId: string; expiresAt: Date }[] = [];
  limiterCalls: string[] = [];
  llmCalls: { messages: ChatMessage[]; timeoutMs: number }[] = [];
  logs: AiRecommendationsLogEvent[] = [];

  constructor(
    public options: {
      userId?: string | null;
      outcome?: RecommendOutcome;
      recommendError?: Error;
      signals?: FamilySignals;
      signalsError?: Error;
      cacheGetError?: Error;
      cacheWriteFails?: boolean;
      allowed?: boolean;
      limiterError?: Error;
      enabled?: boolean;
      updatedAt?: string;
      llm?: () => Promise<LlmResult>;
    } = {},
  ) {}

  deps(): Deps {
    return {
      repo: {
        getUserId: () => Promise.resolve(this.options.userId === undefined ? "user-1" : this.options.userId),
        recommend: (limit, profileId) => {
          this.recommendCalls.push({ limit, profileId });
          if (this.options.recommendError) return Promise.reject(this.options.recommendError);
          const outcome = this.options.outcome ?? { kind: "rows", rows: [row(1), row(2), row(3)] };
          return Promise.resolve(
            outcome.kind === "rows" ? { kind: "rows", rows: outcome.rows.slice(0, limit) } as RecommendOutcome : outcome,
          );
        },
        fetchActivities: (ids) => {
          this.fetchedIds.push(ids);
          // Returned in another order: the handler must keep the order of the rows
          return Promise.resolve(
            ids.map((id) => ({
              id,
              title: `Activity ${id.slice(-2)}`,
              category: "music",
              target_age_ranges: ["7-9"],
              type: "whole_year",
              price: 30,
              price_period: "per_month",
              updated_at: this.options.updatedAt ?? "2027-01-01T00:00:00Z",
            })).reverse(),
          );
        },
        getSignals: () => {
          this.signalCalls++;
          if (this.options.signalsError) return Promise.reject(this.options.signalsError);
          return Promise.resolve(this.options.signals ?? SIGNALS);
        },
      },
      cache: {
        get: (key) => {
          if (this.options.cacheGetError) return Promise.reject(this.options.cacheGetError);
          return Promise.resolve(this.cache.get(key) ?? null);
        },
        set: (key, userId, value, expiresAt) => {
          if (this.options.cacheWriteFails) return Promise.reject(new Error("cache down"));
          this.cache.set(key, value);
          this.cacheWrites.push({ key, userId, expiresAt });
          return Promise.resolve();
        },
      },
      limiter: {
        allow: (userId) => {
          this.limiterCalls.push(userId);
          if (this.options.limiterError) return Promise.reject(this.options.limiterError);
          return Promise.resolve(this.options.allowed ?? true);
        },
      },
      llm: (messages, timeoutMs) => {
        this.llmCalls.push({ messages, timeoutMs });
        return this.options.llm ? this.options.llm() : Promise.resolve(answer([3, 1, 2]));
      },
      enabled: this.options.enabled ?? true,
      now: () => NOW,
      log: (event) => this.logs.push(event),
    };
  }
}

async function call(fakes: Fakes, body: unknown = {}, method = "POST") {
  const init: RequestInit = { method };
  if (method === "POST") init.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await handleRequest(new Request("http://localhost/ai-recommendations", init), fakes.deps());
  return { status: res.status, body: await res.json() };
}

const ids = (body: { activities: { activity: { id: string } }[] }) => body.activities.map((a) => a.activity.id);
const reasons = (body: { activities: { reason: string | null }[] }) => body.activities.map((a) => a.reason);
const RULES_ORDER = [activityId(1), activityId(2), activityId(3)];

function assertRules(body: { status: string; source: string; activities: { activity: { id: string } }[] }) {
  assertEquals(body.status, "OK");
  assertEquals(body.source, "rules");
  assertEquals(ids(body), RULES_ORDER);
  assertEquals(reasons(body as never), [null, null, null]);
}

// ---------- success ----------

Deno.test("returns the order of the LLM with its reasons and caches it", async () => {
  const fakes = new Fakes();
  const { status, body } = await call(fakes);
  assertEquals(status, 200);
  assertEquals(body.status, "OK");
  assertEquals(body.source, "ai");
  assertEquals(ids(body), [activityId(3), activityId(1), activityId(2)]);
  assert(reasons(body).every((reason) => typeof reason === "string" && reason.startsWith(REASON)));
  assertEquals(body.activities[0].matched_profiles, [ANA]);
  assertEquals(body.activities[0].distance_meters, 300);
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready"]);
  assertEquals(fakes.cacheWrites.length, 1);
  assertEquals(fakes.cacheWrites[0].userId, "user-1");
  assertEquals(fakes.cacheWrites[0].expiresAt.getTime(), NOW.getTime() + CACHE_TTL_MS);
});

Deno.test("keeps the activities that overlap an enrolment last, whatever the LLM says (#264)", async () => {
  // The LLM puts 3 first, but 3 overlaps an enrolment of the family
  const rows = [row(1), row(2), { ...row(3), schedule_conflict: true }];
  const fakes = new Fakes({ outcome: { kind: "rows", rows }, llm: () => Promise.resolve(answer([3, 2, 1])) });
  const { body } = await call(fakes);
  assertEquals(body.source, "ai");
  assertEquals(ids(body), [activityId(2), activityId(1), activityId(3)]);
  assertEquals(body.activities[2].schedule_conflict, true);
});

Deno.test("asks for the candidates of the rules and passes the active profile", async () => {
  const fakes = new Fakes();
  await call(fakes, { profile_id: PROFILE });
  assertEquals(fakes.recommendCalls, [{ limit: AI_CANDIDATES, profileId: PROFILE }]);
  const without = new Fakes();
  await call(without);
  assertEquals(without.recommendCalls, [{ limit: AI_CANDIDATES, profileId: null }]);
});

Deno.test("an empty body is accepted", async () => {
  const fakes = new Fakes();
  const res = await handleRequest(new Request("http://localhost/x", { method: "POST" }), fakes.deps());
  assertEquals(res.status, 200);
});

Deno.test("with a single candidate it still asks the LLM, for the reason", async () => {
  const fakes = new Fakes({ outcome: { kind: "rows", rows: [row(1)] }, llm: () => Promise.resolve(answer([1])) });
  const { body } = await call(fakes);
  assertEquals(body.source, "ai");
  assertEquals(ids(body), [activityId(1)]);
  assertEquals(fakes.llmCalls.length, 1);
});

Deno.test("the prompt has no names, dates of birth or ids", async () => {
  const fakes = new Fakes();
  await call(fakes, { profile_id: PROFILE });
  const sent = fakes.llmCalls[0].messages.map((message) => message.content).join("\n");
  assert(!sent.includes("Ana"));
  assert(!sent.includes(PROFILE));
  assert(!sent.includes(activityId(1)));
  assert(!/\d{4}-\d{2}-\d{2}/.test(sent));
  assert(sent.includes('"ref":"p1"') && sent.includes('"ref":"c1"'));
});

Deno.test("uses the timeout of the AI and the locale of the request", async () => {
  const fakes = new Fakes();
  await call(fakes, { locale: "ca" });
  assertEquals(fakes.llmCalls[0].timeoutMs, AI_TIMEOUT_MS);
  assert(fakes.llmCalls[0].messages[0].content.includes("Write in Catalan"));
  const english = new Fakes();
  await call(english);
  assert(english.llmCalls[0].messages[0].content.includes("Write in English"));
});

// ---------- cache ----------

Deno.test("an identical second call is a cache hit: no LLM and no limit", async () => {
  const fakes = new Fakes();
  const first = await call(fakes);
  const second = await call(fakes);
  assertEquals(second.body, first.body);
  assertEquals(fakes.llmCalls.length, 1);
  assertEquals(fakes.limiterCalls.length, 1);
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready", "cache_hit"]);
});

Deno.test("reordering interests keeps the same cached recommendations", async () => {
  const interests = ["music", "art", "music", "football"];
  const fakes = new Fakes({
    signals: { ...SIGNALS, profiles: [{ ...SIGNALS.profiles[0], interests }] },
  });
  const first = await call(fakes);
  fakes.options.signals = {
    ...SIGNALS,
    profiles: [{ ...SIGNALS.profiles[0], interests: [...interests].reverse() }],
  };
  const second = await call(fakes);
  assertEquals(second.body, first.body);
  assertEquals(fakes.llmCalls.length, 1);
  assertEquals(fakes.limiterCalls.length, 1);
});

Deno.test("another locale, profile, signal or candidate version gets a new answer", async () => {
  const fakes = new Fakes();
  await call(fakes);
  await call(fakes, { locale: "es" });
  await call(fakes, { profile_id: PROFILE });
  fakes.options.signals = { ...SIGNALS, searchedCategories: ["swimming", "tennis"] };
  await call(fakes);
  fakes.options.signals = undefined;
  fakes.options.updatedAt = "2027-02-02T00:00:00Z";
  await call(fakes);
  assertEquals(fakes.llmCalls.length, 5);
  assertEquals(new Set(fakes.cacheWrites.map((write) => write.key)).size, 5);
});

Deno.test("another customer does not share the answer", async () => {
  const fakes = new Fakes();
  await call(fakes);
  fakes.options.userId = "user-2";
  await call(fakes);
  assertEquals(fakes.llmCalls.length, 2);
});

Deno.test("a cached list that does not match the candidates is ignored", async () => {
  const fakes = new Fakes();
  await call(fakes);
  const [key] = [...fakes.cache.keys()];
  fakes.cache.set(key, { items: [{ activity_id: activityId(99), reason: REASON }] });
  const { body } = await call(fakes);
  assertEquals(body.source, "ai");
  assertEquals(fakes.llmCalls.length, 2);
  fakes.cache.set(key, { items: [{ activity_id: activityId(1), reason: REASON }] });
  await call(fakes);
  assertEquals(fakes.llmCalls.length, 3);
});

Deno.test("an answer that cannot be cached is still returned", async () => {
  const fakes = new Fakes({ cacheWriteFails: true });
  const { body } = await call(fakes);
  assertEquals(body.source, "ai");
  assertEquals(fakes.logs.map((log) => log.outcome), ["ready"]);
});

// ---------- fallback to the rules ----------

async function assertFallback(fakes: Fakes, outcome: string, body: unknown = {}) {
  const { status, body: answerBody } = await call(fakes, body);
  assertEquals(status, 200);
  assertRules(answerBody);
  assertEquals(fakes.logs.map((log) => log.outcome), [outcome]);
  assertEquals(fakes.cacheWrites.length, 0);
}

Deno.test("disabled: the rules, without reading signals, cache, limit or LLM", async () => {
  const fakes = new Fakes({ enabled: false });
  await assertFallback(fakes, "disabled");
  assertEquals(fakes.signalCalls, 0);
  assertEquals(fakes.limiterCalls.length, 0);
  assertEquals(fakes.llmCalls.length, 0);
});

Deno.test("over the limit: the rules, without calling the LLM", async () => {
  const fakes = new Fakes({ allowed: false });
  await assertFallback(fakes, "rate_limited");
  assertEquals(fakes.llmCalls.length, 0);
});

Deno.test("a timeout of the LLM: the rules", async () => {
  await assertFallback(
    new Fakes({ llm: () => Promise.reject(new LlmError("timeout", "LLM timed out")) }),
    "timeout",
  );
});

Deno.test("an error of the LLM: the rules", async () => {
  await assertFallback(
    new Fakes({ llm: () => Promise.reject(new LlmError("http", "LLM returned HTTP 500")) }),
    "llm_error",
  );
  await assertFallback(
    new Fakes({ llm: () => Promise.reject(new LlmError("empty", "empty")) }),
    "llm_error",
  );
});

const INVALID_ANSWERS: [string, () => Promise<LlmResult>][] = [
  ["a missing candidate", () => Promise.resolve(answer([1, 2]))],
  ["a repeated candidate", () => Promise.resolve(answer([1, 1, 2]))],
  ["an unknown candidate", () => Promise.resolve(answer([1, 2, 7]))],
  ["not JSON", () => Promise.resolve({ ...answer([1, 2, 3]), content: "sorry" })],
  [
    "a reason with a link",
    () =>
      Promise.resolve({
        ...answer([1, 2, 3]),
        content: JSON.stringify({
          recommendations: [1, 2, 3].map((n) => ({ ref: `c${n}`, reason: "See https://example.org" })),
        }),
      }),
  ],
];

for (const [what, llm] of INVALID_ANSWERS) {
  Deno.test(`an invalid answer (${what}): the rules, and nothing is cached`, async () => {
    await assertFallback(new Fakes({ llm }), "invalid_output");
  });
}

Deno.test("a failure of the signals, the cache or the limit: the rules", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    await assertFallback(new Fakes({ signalsError: new Error("db down") }), "ai_error");
    await assertFallback(new Fakes({ cacheGetError: new Error("db down") }), "ai_error");
    await assertFallback(new Fakes({ limiterError: new Error("db down") }), "ai_error");
  } finally {
    console.error = quiet;
  }
});

Deno.test("the failure of the AI only logs its message, never family data", async () => {
  const messages: unknown[][] = [];
  const quiet = console.error;
  console.error = (...args: unknown[]) => messages.push(args);
  try {
    await call(new Fakes({ signalsError: new Error("signals query failed") }));
  } finally {
    console.error = quiet;
  }
  assertEquals(messages, [["ai-recommendations: AI step failed", "signals query failed"]]);
});

// ---------- statuses and errors ----------

for (const missing of ["NO_CITY", "NO_PROFILES", "INCOMPLETE_PROFILES"] as const) {
  Deno.test(`says ${missing} when the customer lacks that data`, async () => {
    const fakes = new Fakes({ outcome: { kind: "missing", status: missing } });
    const { status, body } = await call(fakes);
    assertEquals(status, 200);
    assertEquals(body, { status: missing, source: "rules", activities: [] });
    assertEquals(fakes.llmCalls.length, 0);
    assertEquals(fakes.logs.map((log) => log.outcome), ["missing_data"]);
  });
}

Deno.test("without candidates it says NO_MATCHES and does not call the LLM", async () => {
  const fakes = new Fakes({ outcome: { kind: "rows", rows: [] } });
  const { status, body } = await call(fakes);
  assertEquals(status, 200);
  assertEquals(body, { status: "NO_MATCHES", source: "rules", activities: [] });
  assertEquals(fakes.fetchedIds.length, 0);
  assertEquals(fakes.llmCalls.length, 0);
  assertEquals(fakes.logs.map((log) => log.outcome), ["no_matches"]);
});

Deno.test("without a valid session it answers 401 and calculates nothing", async () => {
  const fakes = new Fakes({ userId: null });
  const { status, body } = await call(fakes);
  assertEquals(status, 401);
  assertEquals(body.error.code, "unauthorized");
  assertEquals(fakes.recommendCalls.length, 0);
  assertEquals(fakes.logs.map((log) => log.outcome), ["unauthorized"]);
});

Deno.test("an account that is not a customer gets 403", async () => {
  const fakes = new Fakes({ recommendError: new HttpError(403, "forbidden", "Only customers have recommendations") });
  const { status, body } = await call(fakes);
  assertEquals(status, 403);
  assertEquals(body.error.code, "forbidden");
  assertEquals(fakes.logs.map((log) => log.outcome), ["forbidden"]);
});

Deno.test("rejects a body that is not valid", async () => {
  for (const body of ["not json", "[]", "5", { profile_id: "abc" }, { profile_id: 5 }, { locale: "fr" }, { locale: 1 }]) {
    const fakes = new Fakes();
    const { status, body: answerBody } = await call(fakes, body);
    assertEquals(status, 400, JSON.stringify(body));
    assertEquals(answerBody.error.code, "invalid_request");
    assertEquals(fakes.recommendCalls.length, 0);
  }
});

Deno.test("only POST and OPTIONS are accepted", async () => {
  const fakes = new Fakes();
  assertEquals((await call(fakes, undefined, "GET")).status, 405);
  const options = await handleRequest(new Request("http://localhost/x", { method: "OPTIONS" }), fakes.deps());
  assertEquals(options.status, 200);
  await options.body?.cancel();
});

Deno.test("an unexpected error is a 500 that hides the details and logs only outcome and time", async () => {
  const fakes = new Fakes({ recommendError: new Error("secret database detail") });
  const quiet = console.error;
  console.error = () => {};
  let result;
  try {
    result = await call(fakes);
  } finally {
    console.error = quiet;
  }
  assertEquals(result.status, 500);
  assertEquals(result.body, { error: { code: "internal_error", message: "Unexpected error" } });
  assertEquals(fakes.logs, [{ outcome: "error", latency_ms: 0 }]);
});

Deno.test("logs only the outcome and the time", async () => {
  const fakes = new Fakes();
  await call(fakes, { profile_id: PROFILE });
  for (const log of fakes.logs) {
    assertEquals(Object.keys(log).sort(), ["latency_ms", "outcome"]);
  }
});
