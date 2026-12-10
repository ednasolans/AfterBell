// remove-photo-background (#188): photo of a marketplace item -> the same
// photo without background, as a PNG. It never saves anything: the app shows
// the new version and the seller chooses which one to keep.
// The logic lives here with its dependencies passed in, so it can be tested
// without Supabase or a real rembg server.

import { decodeBase64, encodeBase64 } from "jsr:@std/encoding@1/base64";
import { RembgError } from "../_shared/rembg.ts";
import { IMAGE_MAX_BYTES, type ImageMimeType, isBase64Image, isImageMimeType } from "../_shared/photoInput.ts";

/**
 * READY: image included (PNG, base64). RATE_LIMITED: too many photos for this
 * user in the current period. UNAVAILABLE: disabled, timeout, invalid answer
 * or a result bigger than the bucket accepts. In every case but READY the app
 * keeps the original photo.
 */
export type BackgroundStatus = "READY" | "RATE_LIMITED" | "UNAVAILABLE";

export interface BackgroundRequest {
  /** The photo in base64, without the "data:" prefix. */
  image: string;
  mimeType: ImageMimeType;
}

/** Counts a call to rembg; false when the user is over the limit. */
export interface RateLimiter {
  allow(userId: string): Promise<boolean>;
}

/** What is logged: an outcome and a time. Never the photo or the user. */
export interface BackgroundLogEvent {
  outcome: "ready" | "rate_limited" | "disabled" | "timeout" | "rembg_error" | "invalid_output" | "too_large" | "error";
  latency_ms: number;
}

export interface Deps {
  getUserId: () => Promise<string | null>;
  limiter: RateLimiter;
  removeBackground: (photo: Uint8Array<ArrayBuffer>, mimeType: ImageMimeType) => Promise<Uint8Array>;
  /** PHOTO_BACKGROUND_ENABLED: turns the feature off without deploying code. */
  enabled: boolean;
  now?: () => Date;
  log?: (event: BackgroundLogEvent) => void;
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

/** The body is { image, mimeType }. */
async function parseRequest(req: Request): Promise<BackgroundRequest> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_request", "The body must be JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "invalid_request", "The body must be a JSON object");
  }
  const { image, mimeType } = body as Record<string, unknown>;
  if (!isImageMimeType(mimeType)) {
    throw new HttpError(400, "invalid_request", '"mimeType" must be image/jpeg, image/png or image/webp');
  }
  if (!isBase64Image(image)) {
    throw new HttpError(400, "invalid_request", '"image" must be a photo in base64 of at most 5 MB');
  }
  return { image, mimeType };
}

function defaultLog(event: BackgroundLogEvent): void {
  console.log(JSON.stringify({ fn: "remove-photo-background", ...event }));
}

function failureOutcome(err: unknown): BackgroundLogEvent["outcome"] | null {
  if (!(err instanceof RembgError)) return null;
  if (err.code === "timeout") return "timeout";
  return err.code === "invalid_output" ? "invalid_output" : "rembg_error";
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }

  const clock = deps.now ?? (() => new Date());
  const started = clock().getTime();
  const log = deps.log ?? defaultLog;
  const reply = (outcome: BackgroundLogEvent["outcome"], status: BackgroundStatus, image?: string) => {
    log({ outcome, latency_ms: clock().getTime() - started });
    return json(200, image === undefined ? { status } : { status, image, mimeType: "image/png" });
  };

  try {
    const request = await parseRequest(req);
    const userId = await deps.getUserId();
    if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");
    if (!deps.enabled) return reply("disabled", "UNAVAILABLE");
    if (!(await deps.limiter.allow(userId))) return reply("rate_limited", "RATE_LIMITED");

    let result: Uint8Array;
    try {
      result = await deps.removeBackground(decodeBase64(request.image), request.mimeType);
    } catch (err) {
      const outcome = failureOutcome(err);
      if (outcome === null) throw err;
      return reply(outcome, "UNAVAILABLE");
    }
    // A PNG can be bigger than the original JPEG: the bucket would reject it
    if (result.length > IMAGE_MAX_BYTES) return reply("too_large", "UNAVAILABLE");
    return reply("ready", "READY", encodeBase64(result));
  } catch (err) {
    if (err instanceof HttpError) {
      return json(err.status, { error: { code: err.code, message: err.message } });
    }
    log({ outcome: "error", latency_ms: clock().getTime() - started });
    console.error("remove-photo-background: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}
