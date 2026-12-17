// ai-recommendations (#190): the rule-based candidates of recommend_activities()
// (#106), reordered by the LLM using the favourites, enrolments and interests
// of the family, with a short reason for each one. If the AI cannot answer
// (disabled, over the limit, timeout, invalid answer, a failure of its own
// data) the rule-based list is returned, so the customer always has a list.
// Dependencies are passed in so it can be tested without Supabase or a real
// LLM. index.ts connects the real ones.

import { type AiLocale, DEFAULT_AI_LOCALE, isAiLocale } from "../_shared/locale.ts";
import { LlmError, type LlmResult } from "../_shared/llm.ts";
import type { ChatMessage } from "../_shared/prompts.ts";
import {
  AI_CANDIDATES,
  AI_RECOMMENDATIONS_PROMPT_VERSION,
  buildRecommendationMessages,
  type CandidateForPrompt,
  type FamilySignals,
  parseRecommendations,
  RecommendationValidationError,
  toRecommendationData,
} from "../_shared/aiRecommendations.ts";
import {
  type ActivityRow,
  joinActivities,
  type MissingDataStatus,
  type RecommendationItem,
  type RecommendOutcome,
} from "../_shared/recommendationCandidates.ts";

/**
 * OK: a list (it can come from the AI or from the rules, see `source`).
 * NO_MATCHES: the customer's data is complete but nothing fits. The other
 * three say which data the customer must add.
 */
export type RecommendationStatus = "OK" | "NO_MATCHES" | MissingDataStatus;

/** ai: reordered by the LLM, with reasons. rules: the order of recommend_activities(). */
export type RecommendationSource = "ai" | "rules";

/** The customer should not wait long for the reasons. */
export const AI_TIMEOUT_MS = 8_000;
/** The same family data and candidates reuse the answer for this long. */
export const CACHE_TTL_MS = 6 * 60 * 60_000;

/** Data access with the caller's session, so RLS applies. */
export interface AiRecommendationsRepository {
  getUserId(): Promise<string | null>;
  /** Throws HttpError(403) when the account is not a customer. */
  recommend(limit: number, profileId: string | null): Promise<RecommendOutcome>;
  fetchActivities(ids: string[]): Promise<ActivityRow[]>;
  getSignals(userId: string): Promise<FamilySignals>;
}

/** The reordered list of one customer: only ids and reasons. */
export interface CachedRecommendations {
  items: { activity_id: string; reason: string }[];
}

/** Answers of one customer. Only the backend (service role) can read or write them. */
export interface RecommendationsCache {
  get(key: string, userId: string): Promise<CachedRecommendations | null>;
  set(key: string, userId: string, value: CachedRecommendations, expiresAt: Date): Promise<void>;
}

/** Counts a call to the LLM; false when the user is over the limit. */
export interface RateLimiter {
  allow(userId: string): Promise<boolean>;
}

/** What is logged: an outcome and a time. Never the user or the family data. */
export interface AiRecommendationsLogEvent {
  outcome:
    | "ready"
    | "cache_hit"
    | "no_matches"
    | "missing_data"
    | "disabled"
    | "rate_limited"
    | "timeout"
    | "llm_error"
    | "invalid_output"
    | "ai_error"
    | "forbidden"
    | "unauthorized"
    | "invalid_request"
    | "error";
  latency_ms: number;
}

export interface Deps {
  repo: AiRecommendationsRepository;
  cache: RecommendationsCache;
  limiter: RateLimiter;
  llm: (messages: ChatMessage[], timeoutMs: number) => Promise<LlmResult>;
  /** AI_RECOMMENDATIONS_ENABLED: turns the AI off without deploying code. */
  enabled: boolean;
  now?: () => Date;
  log?: (event: AiRecommendationsLogEvent) => void;
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** An error that becomes an HTTP response with a code. */
export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The body is optional: { profile_id?, locale? }. Without it the family is
 * explored without an active profile and the reasons are in English.
 */
export async function parseRequest(req: Request): Promise<{ profileId: string | null; locale: AiLocale }> {
  const text = await req.text();
  let input: Record<string, unknown> = {};
  if (text.trim() !== "") {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new HttpError(400, "invalid_request", "The body must be JSON");
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new HttpError(400, "invalid_request", "The body must be a JSON object");
    }
    input = body as Record<string, unknown>;
  }
  const { profile_id: profileId = null, locale = DEFAULT_AI_LOCALE } = input;
  if (profileId !== null && (typeof profileId !== "string" || !UUID.test(profileId))) {
    throw new HttpError(400, "invalid_request", '"profile_id" must be a UUID');
  }
  if (!isAiLocale(locale)) {
    throw new HttpError(400, "invalid_request", '"locale" must be ca, es or en');
  }
  return { profileId, locale };
}

/**
 * Same prompt version, customer, language, active profile, candidates (and
 * when they last changed) and family signals -> same key. Any change in them
 * gives a new key, so a stale answer is never shown. Only the hash is stored.
 */
export async function cacheKey(input: {
  userId: string;
  locale: AiLocale;
  profileId: string | null;
  items: RecommendationItem[];
  signals: FamilySignals;
}): Promise<string> {
  const { signals } = input;
  const source = JSON.stringify([
    AI_RECOMMENDATIONS_PROMPT_VERSION,
    input.userId,
    input.locale,
    input.profileId,
    input.items.map((item) => [item.activity.id, item.activity.updated_at ?? null]),
    signals.profiles.map((profile) => [profile.ageRange, [...profile.interests].sort()]),
    signals.searchedCategories,
    signals.favourites.map((favourite) => favourite.activityId),
    signals.enrolments.map((enrolment) => [enrolment.activityId, enrolment.status]),
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function defaultLog(event: AiRecommendationsLogEvent): void {
  console.log(JSON.stringify({ fn: "ai-recommendations", ...event }));
}

function toCandidate(item: RecommendationItem): CandidateForPrompt {
  const { activity } = item;
  return {
    id: activity.id,
    title: String(activity.title ?? ""),
    category: String(activity.category ?? ""),
    targetAgeRanges: (activity.target_age_ranges as string[] | undefined) ?? [],
    type: String(activity.type ?? ""),
    price: Number(activity.price ?? 0),
    pricePeriod: String(activity.price_period ?? ""),
    matchedProfileIds: item.matched_profiles.map((profile) => profile.id),
    distanceMeters: item.distance_meters,
  };
}

/** A recommendation with its reason (null when the order comes from the rules). */
interface Ordered {
  item: RecommendationItem;
  reason: string | null;
}

type AiOutcome = AiRecommendationsLogEvent["outcome"];

/** The answer of the AI step: the reordered list, or why the rules are used. */
type AiResult = { outcome: "ready" | "cache_hit"; ordered: Ordered[] } | { outcome: AiOutcome; ordered: null };

function failureOutcome(err: unknown): AiOutcome | null {
  if (err instanceof LlmError) return err.code === "timeout" ? "timeout" : "llm_error";
  if (err instanceof RecommendationValidationError) return "invalid_output";
  return null;
}

/** The cached list, when it has exactly the candidates of now. */
function fromCache(cached: CachedRecommendations, items: RecommendationItem[]): Ordered[] | null {
  const byId = new Map(items.map((item) => [item.activity.id, item]));
  const ordered: Ordered[] = [];
  for (const { activity_id, reason } of cached.items) {
    const item = byId.get(activity_id);
    if (!item) return null;
    byId.delete(activity_id);
    ordered.push({ item, reason });
  }
  return byId.size === 0 ? ordered : null;
}

/** Calls the LLM once. The caller decides the outcome from the error. */
async function generate(
  deps: Deps,
  items: RecommendationItem[],
  signals: FamilySignals,
  profileId: string | null,
  locale: AiLocale,
): Promise<Ordered[]> {
  const { data } = toRecommendationData(items.map(toCandidate), signals, profileId);
  const result = await deps.llm(buildRecommendationMessages(data, locale), AI_TIMEOUT_MS);
  return parseRecommendations(result.content, items.length).map(({ index, reason }) => ({
    item: items[index],
    reason,
  }));
}

/**
 * Steps of the AI: signals, cache, limit and LLM. It never throws: any failure
 * becomes an outcome and the caller answers with the rule-based list.
 */
async function reorder(
  deps: Deps,
  userId: string,
  items: RecommendationItem[],
  profileId: string | null,
  locale: AiLocale,
  now: Date,
): Promise<AiResult> {
  if (!deps.enabled) return { outcome: "disabled", ordered: null };
  try {
    const signals = await deps.repo.getSignals(userId);
    const key = await cacheKey({ userId, locale, profileId, items, signals });
    const cached = await deps.cache.get(key, userId);
    const cachedOrder = cached === null ? null : fromCache(cached, items);
    if (cachedOrder !== null) return { outcome: "cache_hit", ordered: cachedOrder };

    // Only calls to the LLM count towards the limit: cached answers are free
    if (!(await deps.limiter.allow(userId))) return { outcome: "rate_limited", ordered: null };

    const ordered = await generate(deps, items, signals, profileId, locale);
    try {
      const value = { items: ordered.map(({ item, reason }) => ({ activity_id: item.activity.id, reason: reason ?? "" })) };
      await deps.cache.set(key, userId, value, new Date(now.getTime() + CACHE_TTL_MS));
    } catch {
      // An answer that cannot be cached is still a valid answer
    }
    return { outcome: "ready", ordered };
  } catch (err) {
    const outcome = failureOutcome(err);
    if (outcome !== null) return { outcome, ordered: null };
    // Only the message: it never contains data of the family
    console.error("ai-recommendations: AI step failed", err instanceof Error ? err.message : err);
    return { outcome: "ai_error", ordered: null };
  }
}

/**
 * The activities that overlap an enrolment of the family stay last (#264), in
 * the order the AI gave them: the AI reorders the others on top of the rules.
 */
function keepConflictsLast(ordered: Ordered[]): Ordered[] {
  return [
    ...ordered.filter(({ item }) => !item.schedule_conflict),
    ...ordered.filter(({ item }) => item.schedule_conflict),
  ];
}

function toResponseItem({ item, reason }: Ordered) {
  return { ...item, reason };
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }

  const clock = deps.now ?? (() => new Date());
  const started = clock().getTime();
  const log = deps.log ?? defaultLog;
  const reply = (outcome: AiOutcome, status: number, body: unknown) => {
    log({ outcome, latency_ms: clock().getTime() - started });
    return json(status, body);
  };

  try {
    const { profileId, locale } = await parseRequest(req);
    const userId = await deps.repo.getUserId();
    if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");

    const candidates = await deps.repo.recommend(AI_CANDIDATES, profileId);
    if (candidates.kind === "missing") {
      return reply("missing_data", 200, { status: candidates.status, source: "rules", activities: [] });
    }
    const rows = candidates.rows.slice(0, AI_CANDIDATES);
    const activities = rows.length === 0 ? [] : await deps.repo.fetchActivities(rows.map((row) => row.activity_id));
    const items = joinActivities(rows, activities);
    if (items.length === 0) {
      return reply("no_matches", 200, { status: "NO_MATCHES", source: "rules", activities: [] });
    }

    const result = await reorder(deps, userId, items, profileId, locale, clock());
    if (result.ordered === null) {
      const rules = items.map((item) => toResponseItem({ item, reason: null }));
      return reply(result.outcome, 200, { status: "OK", source: "rules", activities: rules });
    }
    return reply(result.outcome, 200, {
      status: "OK",
      source: "ai",
      activities: keepConflictsLast(result.ordered).map(toResponseItem),
    });
  } catch (err) {
    if (err instanceof HttpError) {
      const outcome = err.status === 403 ? "forbidden" : err.status === 401 ? "unauthorized" : "invalid_request";
      return reply(outcome, err.status, { error: { code: err.code, message: err.message } });
    }
    log({ outcome: "error", latency_ms: clock().getTime() - started });
    console.error("ai-recommendations: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}
