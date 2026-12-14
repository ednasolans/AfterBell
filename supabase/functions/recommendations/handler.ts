// recommendations (#107): the recommended activities of the logged-in customer,
// one page at a time. The calculation lives in the recommend_activities() SQL
// function (#106); this function adds the activity data, the pagination and a
// clear status when data is missing. Dependencies are passed in so it can be
// tested without Supabase. index.ts connects the real ones.

import {
  type ActivityRow,
  joinActivities,
  type RecommendOutcome,
} from "../_shared/recommendationCandidates.ts";

// The tests and the repository import these types from here
export type {
  ActivityRow,
  MatchedProfile,
  RecommendationRow,
  RecommendOutcome,
} from "../_shared/recommendationCandidates.ts";

export const DEFAULT_LIMIT = 20;
// recommend_activities() returns at most 50 rows and one more is asked for to
// know whether there is a next page, so the maximum must stay below 50.
export const MAX_LIMIT = 40;

/**
 * OK: a page of recommendations. NO_MATCHES: the customer's data is complete
 * but nothing fits. The other three say which data the customer must add.
 */
export type RecommendationStatus =
  | "OK"
  | "NO_MATCHES"
  | "NO_CITY"
  | "NO_PROFILES"
  | "INCOMPLETE_PROFILES";

/** Data access with the caller's session, so RLS applies. */
export interface RecommendationsRepository {
  getUserId(): Promise<string | null>;
  /**
   * Throws HttpError(403) when the account is not a customer. profileId (the
   * profile the customer is exploring for) goes first among the activities
   * that fit as many profiles; null keeps the plain order.
   */
  recommend(limit: number, offset: number, profileId: string | null): Promise<RecommendOutcome>;
  fetchActivities(ids: string[]): Promise<ActivityRow[]>;
}

/** What is logged: an outcome and a time. Never the user or the family data. */
export interface RecommendationsLogEvent {
  outcome: "ok" | "no_matches" | "missing_data" | "forbidden" | "unauthorized" | "invalid_request" | "error";
  latency_ms: number;
}

export interface Deps {
  repo: RecommendationsRepository;
  now?: () => Date;
  log?: (event: RecommendationsLogEvent) => void;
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

function optionalInteger(value: unknown, field: string, min: number, max: number): number | null {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw new HttpError(400, "invalid_request", `"${field}" must be a whole number from ${min} to ${max}`);
  }
  return value as number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function optionalUuid(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new HttpError(400, "invalid_request", `"${field}" must be a UUID`);
  }
  return value;
}

/**
 * The body is optional: { limit?, offset?, profile_id? }. Without it the first
 * page is returned in the plain order.
 */
export async function parsePage(
  req: Request,
): Promise<{ limit: number; offset: number; profileId: string | null }> {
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
  return {
    limit: optionalInteger(input.limit, "limit", 1, MAX_LIMIT) ?? DEFAULT_LIMIT,
    offset: optionalInteger(input.offset, "offset", 0, 100_000) ?? 0,
    profileId: optionalUuid(input.profile_id, "profile_id"),
  };
}

function defaultLog(event: RecommendationsLogEvent): void {
  console.log(JSON.stringify({ fn: "recommendations", ...event }));
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }

  const clock = deps.now ?? (() => new Date());
  const started = clock().getTime();
  const log = deps.log ?? defaultLog;
  const reply = (outcome: RecommendationsLogEvent["outcome"], status: number, body: unknown) => {
    log({ outcome, latency_ms: clock().getTime() - started });
    return json(status, body);
  };

  try {
    const { limit, offset, profileId } = await parsePage(req);
    const userId = await deps.repo.getUserId();
    if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");

    // One more row than the page tells whether there is a next page
    const outcome = await deps.repo.recommend(limit + 1, offset, profileId);
    const pagination = { limit, offset };
    if (outcome.kind === "missing") {
      return reply("missing_data", 200, {
        status: outcome.status,
        activities: [],
        pagination: { ...pagination, has_more: false },
      });
    }

    const page = outcome.rows.slice(0, limit);
    const hasMore = outcome.rows.length > limit;
    const activities = page.length === 0 ? [] : await deps.repo.fetchActivities(page.map((row) => row.activity_id));
    const items = joinActivities(page, activities);
    // An empty first page is "nothing fits"; an empty later page is only the end of the list
    const noMatches = items.length === 0 && offset === 0;
    return reply(noMatches ? "no_matches" : "ok", 200, {
      status: noMatches ? "NO_MATCHES" : "OK",
      activities: items,
      pagination: { ...pagination, has_more: hasMore },
    });
  } catch (err) {
    if (err instanceof HttpError) {
      const outcome = err.status === 403 ? "forbidden" : err.status === 401 ? "unauthorized" : "invalid_request";
      return reply(outcome, err.status, { error: { code: err.code, message: err.message } });
    }
    log({ outcome: "error", latency_ms: clock().getTime() - started });
    console.error("recommendations: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}
