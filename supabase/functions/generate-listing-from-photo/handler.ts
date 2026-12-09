// generate-listing-from-photo (#187): photo of an item -> AI suggestion for
// the sale form (title, type, sport and description). It never saves or
// publishes anything: the app pre-fills the empty fields and the seller
// reviews and saves the item. The logic lives here with its dependencies
// passed in, so it can be tested without Supabase or a real LLM.

import { type AiLocale, DEFAULT_AI_LOCALE, isAiLocale } from "../_shared/locale.ts";
import { LlmError, type LlmMessage, type LlmResult } from "../_shared/llm.ts";
import {
  buildListingMessages,
  LISTING_PROMPT_VERSION,
  type ListingSuggestion,
  ListingValidationError,
  parseListing,
} from "../_shared/listingFromPhoto.ts";

/**
 * READY: listing included. NOT_RECOGNISED: no clear item in the photo.
 * UNAVAILABLE: disabled, timeout or invalid answer. RATE_LIMITED: too many
 * photos for this user in the current period. In every case but READY the
 * app keeps the form empty.
 */
export type ListingStatus = "READY" | "NOT_RECOGNISED" | "UNAVAILABLE" | "RATE_LIMITED";

export const LISTING_TIMEOUT_MS = 15_000;
/** The same photo reuses the answer for a week. */
export const CACHE_TTL_MS = 7 * 24 * 60 * 60_000;
// Same formats and size as the bucket marketplace-photos (5 MB)
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_MAX_BASE64_CHARS = Math.ceil((5 * 1024 * 1024) / 3) * 4;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

export interface ListingRequest {
  /** The photo in base64, without the "data:" prefix. */
  image: string;
  mimeType: ImageMimeType;
  locale: AiLocale;
}

/** Data access with the caller's session. */
export interface ListingRepository {
  getUserId(): Promise<string | null>;
  /** Names of the category catalogue: the sports the AI can choose from. */
  getCategories(): Promise<string[]>;
}

/** The answer for one photo. listing null: not recognised. */
export interface CachedListing {
  listing: ListingSuggestion | null;
}

/** Shared answers. Only the backend (service role) can read or write them. */
export interface ListingCache {
  get(key: string): Promise<CachedListing | null>;
  set(key: string, value: CachedListing, expiresAt: Date): Promise<void>;
}

/** Counts a call to the LLM; false when the user is over the limit. */
export interface RateLimiter {
  allow(userId: string): Promise<boolean>;
}

/** What is logged: an outcome and a time. Never the photo or the user. */
export interface ListingLogEvent {
  outcome:
    | "ready"
    | "not_recognised"
    | "cache_hit"
    | "rate_limited"
    | "disabled"
    | "timeout"
    | "llm_error"
    | "invalid_output"
    | "error";
  latency_ms: number;
}

export interface Deps {
  repo: ListingRepository;
  cache: ListingCache;
  limiter: RateLimiter;
  llm: (messages: LlmMessage[], timeoutMs: number) => Promise<LlmResult>;
  /** MARKETPLACE_AI_ENABLED: turns the feature off without deploying code. */
  enabled: boolean;
  now?: () => Date;
  log?: (event: ListingLogEvent) => void;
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

function isImageMimeType(value: unknown): value is ImageMimeType {
  return typeof value === "string" && (IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

/** The body is { image, mimeType, locale }. */
async function parseRequest(req: Request): Promise<ListingRequest> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_request", "The body must be JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "invalid_request", "The body must be a JSON object");
  }
  const { image, mimeType, locale = DEFAULT_AI_LOCALE } = body as Record<string, unknown>;
  if (!isAiLocale(locale)) {
    throw new HttpError(400, "invalid_request", '"locale" must be ca, es or en');
  }
  if (!isImageMimeType(mimeType)) {
    throw new HttpError(400, "invalid_request", '"mimeType" must be image/jpeg, image/png or image/webp');
  }
  if (typeof image !== "string" || image.length > IMAGE_MAX_BASE64_CHARS || !BASE64.test(image)) {
    throw new HttpError(400, "invalid_request", '"image" must be a photo in base64 of at most 5 MB');
  }
  return { image, mimeType, locale };
}

/** Same photo, language and categories -> same key. Only the hash is stored. */
export async function cacheKey(request: ListingRequest, categories: readonly string[]): Promise<string> {
  const source = JSON.stringify([
    LISTING_PROMPT_VERSION,
    request.locale,
    [...categories].sort(),
    request.mimeType,
    request.image,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function defaultLog(event: ListingLogEvent): void {
  console.log(JSON.stringify({ fn: "generate-listing-from-photo", ...event }));
}

function failureOutcome(err: unknown): ListingLogEvent["outcome"] | null {
  if (err instanceof LlmError) return err.code === "timeout" ? "timeout" : "llm_error";
  if (err instanceof ListingValidationError) return "invalid_output";
  return null;
}

function successOutcome(answer: CachedListing, fromCache: boolean): ListingLogEvent["outcome"] {
  if (fromCache) return "cache_hit";
  return answer.listing ? "ready" : "not_recognised";
}

/** Calls the LLM once. The caller decides the status from the error. */
async function generate(deps: Deps, request: ListingRequest, categories: string[]): Promise<CachedListing> {
  const photo = `data:${request.mimeType};base64,${request.image}`;
  const result = await deps.llm(buildListingMessages(photo, request.locale, categories), LISTING_TIMEOUT_MS);
  return { listing: parseListing(result.content, categories) };
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }

  const clock = deps.now ?? (() => new Date());
  const started = clock().getTime();
  const log = deps.log ?? defaultLog;
  const reply = (outcome: ListingLogEvent["outcome"], status: ListingStatus, listing?: ListingSuggestion) => {
    log({ outcome, latency_ms: clock().getTime() - started });
    return json(200, listing === undefined ? { status } : { status, listing });
  };
  const answer = (value: CachedListing, fromCache: boolean) =>
    value.listing
      ? reply(successOutcome(value, fromCache), "READY", value.listing)
      : reply(successOutcome(value, fromCache), "NOT_RECOGNISED");

  try {
    const request = await parseRequest(req);
    const userId = await deps.repo.getUserId();
    if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");
    if (!deps.enabled) return reply("disabled", "UNAVAILABLE");

    const categories = await deps.repo.getCategories();
    const key = await cacheKey(request, categories);
    const cached = await deps.cache.get(key);
    if (cached !== null) return answer(cached, true);

    // Only calls to the LLM count towards the limit: cached answers are free
    if (!(await deps.limiter.allow(userId))) return reply("rate_limited", "RATE_LIMITED");

    let generated: CachedListing;
    try {
      generated = await generate(deps, request, categories);
    } catch (err) {
      const outcome = failureOutcome(err);
      if (outcome === null) throw err;
      return reply(outcome, "UNAVAILABLE");
    }

    try {
      await deps.cache.set(key, generated, new Date(clock().getTime() + CACHE_TTL_MS));
    } catch {
      // An answer that cannot be cached is still a valid answer
    }
    return answer(generated, false);
  } catch (err) {
    if (err instanceof HttpError) {
      return json(err.status, { error: { code: err.code, message: err.message } });
    }
    log({ outcome: "error", latency_ms: clock().getTime() - started });
    console.error("generate-listing-from-photo: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}