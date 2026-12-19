import { EDGE_RESPONSE_HEADERS, json } from "../_shared/http.ts";
// notify-new-activity (#160): a provider published an activity -> a push
// notification to the families interested in its category.
// The app calls it right after publishing. All the logic lives here, with its
// dependencies passed in, so it can be tested without Supabase, Expo or a real
// LLM. index.ts connects the real ones.
 
import { LlmError, type LlmResult } from "../_shared/llm.ts";
import { type AiLocale, DEFAULT_AI_LOCALE, isAiLocale } from "../_shared/locale.ts";
import {
  type ActivityForNotification,
  buildNotificationMessages,
  type NotificationText,
  NotificationValidationError,
  parseNotificationTexts,
  templateText,
} from "../_shared/notification.ts";
import type { ChatMessage } from "../_shared/prompts.ts";
 
/** The notification must not wait long: a template is better than nothing. */
export const NOTIFICATION_LLM_TIMEOUT_MS = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 
export interface PublishedActivity extends ActivityForNotification {
  id: string;
  providerId: string;
  status: string;
}
 
/** A device of a family to notify, with the language of its app (or null). */
export interface Recipient {
  accountId: string;
  token: string;
  language: string | null;
}
 
export type TextSource = "ai" | "template";
 
/** Data read with the caller's session, so RLS applies. */
export interface ActivityRepository {
  getUserId(): Promise<string | null>;
  getActivity(id: string): Promise<PublishedActivity | null>;
}
 
/** Recipients and log, with the secret key (backend only). */
export interface NotificationStore {
  recipients(activityId: string): Promise<Recipient[]>;
  /** Logs the notification and returns the accounts that can receive it. */
  claim(activityId: string, accountIds: string[], text: NotificationText, source: TextSource): Promise<string[]>;
  /** Removes tokens that Expo says no longer exist (app uninstalled). */
  removeTokens(tokens: string[]): Promise<void>;
}
 
export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { url: string; activityId: string };
}
 
/** Sends the messages and returns the tokens that no longer exist. */
export type PushSender = (messages: PushMessage[]) => Promise<string[]>;
 
/** What is logged: counts and an outcome. Never tokens, users or texts. */
export interface NotifyLogEvent {
  outcome: "sent" | "no_recipients" | "send_failed" | "error";
  recipients: number;
  sent: number;
  source: TextSource | null;
  llm_failure: "disabled" | "timeout" | "llm_error" | "invalid_output" | null;
  latency_ms: number;
}
 
export interface Deps {
  repo: ActivityRepository;
  store: NotificationStore;
  llm: (messages: ChatMessage[], timeoutMs: number) => Promise<LlmResult>;
  send: PushSender;
  /** NOTIFICATIONS_AI_ENABLED: false uses the template, without deploying code. */
  aiEnabled: boolean;
  now?: () => Date;
  log?: (event: NotifyLogEvent) => void;
}
 
export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = "HttpError";
  }
}
 
/** The body is { activityId }. */
export async function parseActivityId(req: Request): Promise<string> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "invalid_request", "The body must be JSON");
  }
  const id = (body as { activityId?: unknown } | null)?.activityId;
  if (typeof id !== "string" || !UUID.test(id)) {
    throw new HttpError(400, "invalid_request", '"activityId" must be a UUID');
  }
  return id;
}
 
/** The language of a recipient's app, or English when it is unknown. */
export function localeOf(recipient: Recipient): AiLocale {
  return isAiLocale(recipient.language) ? recipient.language : DEFAULT_AI_LOCALE;
}
 
interface Texts {
  texts: Record<AiLocale, NotificationText>;
  sources: Record<AiLocale, TextSource>;
  failure: NotifyLogEvent["llm_failure"];
}
 
function textFailure(err: unknown): NonNullable<NotifyLogEvent["llm_failure"]> {
  if (err instanceof LlmError) return err.code === "timeout" ? "timeout" : "llm_error";
  if (err instanceof NotificationValidationError) return "invalid_output";
  throw err;
}

/** One LLM call for every language; each missing language gets the template. */
async function writeTexts(deps: Deps, activity: PublishedActivity, locales: AiLocale[]): Promise<Texts> {
  let fromAi: Partial<Record<AiLocale, NotificationText>> = {};
  let failure: NotifyLogEvent["llm_failure"] = null;
  if (deps.aiEnabled) {
    try {
      const result = await deps.llm(buildNotificationMessages(activity, locales), NOTIFICATION_LLM_TIMEOUT_MS);
      fromAi = parseNotificationTexts(result.content, locales);
    } catch (err) {
      failure = textFailure(err);
    }
  } else {
    failure = "disabled";
  }
  const texts = {} as Record<AiLocale, NotificationText>;
  const sources = {} as Record<AiLocale, TextSource>;
  for (const locale of locales) {
    const ai = fromAi[locale];
    texts[locale] = ai ?? templateText(activity, locale);
    sources[locale] = ai ? "ai" : "template";
  }
  return { texts, sources, failure };
}
 
async function claimRecipients(
  store: NotificationStore,
  activityId: string,
  recipients: Recipient[],
  locales: AiLocale[],
  { texts, sources }: Texts,
): Promise<Set<string>> {
  // Claim before sending so a family that already got a notification today is skipped.
  const claimed = new Set<string>();
  for (const locale of locales) {
    const accountIds = [...new Set(recipients.filter((r) => localeOf(r) === locale).map((r) => r.accountId))];
    for (const id of await store.claim(activityId, accountIds, texts[locale], sources[locale])) {
      claimed.add(id);
    }
  }
  return claimed;
}

async function requirePublishedActivity(repo: ActivityRepository, activityId: string): Promise<PublishedActivity> {
  const userId = await repo.getUserId();
  if (!userId) throw new HttpError(401, "unauthorized", "Invalid or expired session");

  // Only the provider of the activity can announce it, and only once published.
  const activity = await repo.getActivity(activityId);
  if (activity?.providerId !== userId) {
    throw new HttpError(404, "not_found", "The activity does not exist or is not yours");
  }
  if (activity.status !== "published") {
    throw new HttpError(409, "not_published", "Only published activities are notified");
  }
  return activity;
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: EDGE_RESPONSE_HEADERS });
  if (req.method !== "POST") {
    return json(405, { error: { code: "method_not_allowed", message: "Use POST" } });
  }
 
  const clock = deps.now ?? (() => new Date());
  const started = clock().getTime();
  const log = deps.log ?? ((event: NotifyLogEvent) => console.log(JSON.stringify({ fn: "notify-new-activity", ...event })));
  const event = (fields: Omit<NotifyLogEvent, "latency_ms">) =>
    log({ ...fields, latency_ms: clock().getTime() - started });
 
  try {
    const activityId = await parseActivityId(req);
    const activity = await requirePublishedActivity(deps.repo, activityId);
 
    const recipients = await deps.store.recipients(activityId);
    if (recipients.length === 0) {
      event({ outcome: "no_recipients", recipients: 0, sent: 0, source: null, llm_failure: null });
      return json(200, { status: "NO_RECIPIENTS", sent: 0 });
    }
 
    const locales = [...new Set(recipients.map(localeOf))];
    const written = await writeTexts(deps, activity, locales);
    const { texts, sources, failure } = written;
    const claimed = await claimRecipients(deps.store, activityId, recipients, locales, written);
 
    const url = `afterbell://activity/${activityId}`;
    const messages: PushMessage[] = recipients
      .filter((recipient) => claimed.has(recipient.accountId))
      .map((recipient) => ({ to: recipient.token, ...texts[localeOf(recipient)], data: { url, activityId } }));
    const source = Object.values(sources).includes("ai") ? "ai" : "template";
 
    try {
      const invalidTokens = messages.length > 0 ? await deps.send(messages) : [];
      if (invalidTokens.length > 0) await deps.store.removeTokens(invalidTokens);
    } catch (err) {
      console.error("notify-new-activity: sending failed", err instanceof Error ? err.message : err);
      event({ outcome: "send_failed", recipients: recipients.length, sent: 0, source, llm_failure: failure });
      return json(502, { error: { code: "send_failed", message: "The notifications could not be sent" } });
    }
 
    event({ outcome: "sent", recipients: recipients.length, sent: messages.length, source, llm_failure: failure });
    return json(200, { status: "SENT", sent: messages.length });
  } catch (err) {
    if (err instanceof HttpError) {
      return json(err.status, { error: { code: err.code, message: err.message } });
    }
    event({ outcome: "error", recipients: 0, sent: 0, source: null, llm_failure: null });
    console.error("notify-new-activity: unexpected error", err instanceof Error ? err.message : err);
    return json(500, { error: { code: "internal_error", message: "Unexpected error" } });
  }
}
