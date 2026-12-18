// notify-enrolment-accepted (#260): a provider accepted an enrolment request
// -> a push "Your request for X was accepted" to the devices of the family.
// The provider's app calls it right after accepting: { requestId }.
// claim_enrolment_acceptance_notification only returns devices the first time,
// so the family gets the push once even if the app calls it twice.
// All the logic lives here, with its dependencies passed in, so it can be
// tested without Supabase or Expo. index.ts connects the real ones.

import { type AiLocale, DEFAULT_AI_LOCALE, isAiLocale } from "../_shared/locale.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The family opens its Enrolments tab when it taps the push. */
export const ENROLMENTS_URL = "afterbell://profile?tab=enrolments";

/** Long titles are cut so the text fits in the notification. */
export const TITLE_MAX_LENGTH = 80;

/** A device of the family, with the language of its app (or null). */
export interface AcceptedRecipient {
  token: string;
  language: string | null;
  activityTitle: string;
}

export interface Deps {
  /** The caller, from the session; null when it is missing or expired. */
  getUserId(): Promise<string | null>;
  /** Claims the push (secret key) and returns the devices; empty if already sent. */
  claim(requestId: string, providerId: string): Promise<AcceptedRecipient[]>;
  /** Sends the messages and returns the tokens that no longer exist. */
  send(messages: PushMessage[]): Promise<string[]>;
  /** Removes tokens that Expo says no longer exist (app uninstalled). */
  removeTokens(tokens: string[]): Promise<void>;
  log?: (event: NotifyAcceptedLogEvent) => void;
}

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { url: string; type: "enrolment_accepted"; requestId: string };
}

/** What is logged: counts and an outcome. Never tokens, users or texts. */
export interface NotifyAcceptedLogEvent {
  outcome: "sent" | "nothing_to_send" | "send_failed" | "error";
  sent: number;
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

/** The body is { requestId }. */
export async function parseRequestId(req: Request): Promise<string> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_request", "The body must be JSON");
  }
  const id = (body as { requestId?: unknown } | null)?.requestId;
  if (typeof id !== "string" || !UUID.test(id)) {
    throw new HttpError(400, "invalid_request", '"requestId" must be a UUID');
  }
  return id;
}

function shorten(title: string): string {
  const trimmed = title.trim();
  return trimmed.length <= TITLE_MAX_LENGTH ? trimmed : `${trimmed.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}…`;
}

const TEXTS: Record<AiLocale, (title: string) => { title: string; body: string }> = {
  ca: (title) => ({ title: "Sol·licitud acceptada", body: `La teva sol·licitud per a ${title} s'ha acceptat.` }),
  es: (title) => ({ title: "Solicitud aceptada", body: `Tu solicitud para ${title} se ha aceptado.` }),
  en: (title) => ({ title: "Request accepted", body: `Your request for ${title} was accepted.` }),
};

/** The text of the push in the language of the family's app (English if unknown). */
export function acceptedText(language: string | null, activityTitle: string): { title: string; body: string } {
  const locale = isAiLocale(language) ? language : DEFAULT_AI_LOCALE;
  return TEXTS[locale](shorten(activityTitle));
}

export function buildMessages(requestId: string, recipients: AcceptedRecipient[]): PushMessage[] {
  return recipients.map((recipient) => ({
    to: recipient.token,
    ...acceptedText(recipient.language, recipient.activityTitle),
    data: { url: ENROLMENTS_URL, type: "enrolment_accepted", requestId },
  }));
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }

  const log = deps.log ??
    ((event: NotifyAcceptedLogEvent) => console.log(JSON.stringify({ fn: "notify-enrolment-accepted", ...event })));

  try {
    const requestId = await parseRequestId(req);
    const userId = await deps.getUserId();
    if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");

    // Empty when the request is not accepted, not of this provider's activity,
    // already notified, or the family has no devices
    const recipients = await deps.claim(requestId, userId);
    if (recipients.length === 0) {
      log({ outcome: "nothing_to_send", sent: 0 });
      return json(200, { status: "NOTHING_TO_SEND", sent: 0 });
    }

    const messages = buildMessages(requestId, recipients);
    try {
      const invalidTokens = await deps.send(messages);
      if (invalidTokens.length > 0) await deps.removeTokens(invalidTokens);
    } catch (err) {
      console.error("notify-enrolment-accepted: sending failed", err instanceof Error ? err.message : err);
      log({ outcome: "send_failed", sent: 0 });
      return json(502, { error: { code: "send_failed", message: "The notification could not be sent" } });
    }

    log({ outcome: "sent", sent: messages.length });
    return json(200, { status: "SENT", sent: messages.length });
  } catch (err) {
    if (err instanceof HttpError) {
      return json(err.status, { error: { code: err.code, message: err.message } });
    }
    log({ outcome: "error", sent: 0 });
    console.error("notify-enrolment-accepted: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}
