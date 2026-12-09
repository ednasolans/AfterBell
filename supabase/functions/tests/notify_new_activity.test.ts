import { assert, assertEquals } from "jsr:@std/assert@1";
import { LlmError, type LlmResult } from "../_shared/llm.ts";
import type { NotificationText } from "../_shared/notification.ts";
import type { ChatMessage } from "../_shared/prompts.ts";
import {
  type Deps,
  handleRequest,
  NOTIFICATION_LLM_TIMEOUT_MS,
  type NotifyLogEvent,
  type PublishedActivity,
  type PushMessage,
  type Recipient,
  type TextSource,
} from "../notify-new-activity/handler.ts";
 
const ACTIVITY_ID = "be000000-0000-0000-0000-000000000001";
 
const ACTIVITY: PublishedActivity = {
  id: ACTIVITY_ID,
  providerId: "club",
  status: "published",
  title: "Tennis for kids",
  category: "tennis",
  city: "Lleida",
  targetAgeRanges: ["7-9"],
};
 
const RECIPIENTS: Recipient[] = [
  { accountId: "anna", token: "ExponentPushToken[anna]", language: "ca" },
  { accountId: "bob", token: "ExponentPushToken[bob-1]", language: null },
  { accountId: "bob", token: "ExponentPushToken[bob-2]", language: null },
];
 
const AI_TEXTS = {
  ca: { title: "Tennis nou a Lleida", body: "Nova activitat de tennis a Lleida." },
  en: { title: "New tennis in Lleida", body: "A new tennis activity in Lleida." },
};
 
function llmAnswer(texts: unknown): Promise<LlmResult> {
  return Promise.resolve({ content: JSON.stringify({ texts }), promptTokens: 1, completionTokens: 1, latencyMs: 1 });
}
 
/** Fake session, database, LLM and Expo: they record what they receive. */
class Fakes {
  claims: { accountIds: string[]; text: NotificationText; source: TextSource }[] = [];
  llmCalls: { messages: ChatMessage[]; timeoutMs: number }[] = [];
  sent: PushMessage[][] = [];
  removed: string[][] = [];
  logs: NotifyLogEvent[] = [];
 
  constructor(
    public options: {
      userId?: string | null;
      activity?: PublishedActivity | null;
      recipients?: Recipient[];
      alreadyNotified?: string[];
      aiEnabled?: boolean;
      llm?: () => Promise<LlmResult>;
      invalidTokens?: string[];
      sendError?: Error;
    } = {},
  ) {}
 
  deps(): Deps {
    return {
      repo: {
        getUserId: () => Promise.resolve(this.options.userId === undefined ? "club" : this.options.userId),
        getActivity: () => Promise.resolve(this.options.activity === undefined ? ACTIVITY : this.options.activity),
      },
      store: {
        recipients: () => Promise.resolve(this.options.recipients ?? RECIPIENTS),
        claim: (_activityId, accountIds, text, source) => {
          this.claims.push({ accountIds, text, source });
          return Promise.resolve(accountIds.filter((id) => !(this.options.alreadyNotified ?? []).includes(id)));
        },
        removeTokens: (tokens) => {
          this.removed.push(tokens);
          return Promise.resolve();
        },
      },
      llm: (messages, timeoutMs) => {
        this.llmCalls.push({ messages, timeoutMs });
        return this.options.llm ? this.options.llm() : llmAnswer(AI_TEXTS);
      },
      send: (messages) => {
        this.sent.push(messages);
        if (this.options.sendError) return Promise.reject(this.options.sendError);
        return Promise.resolve(this.options.invalidTokens ?? []);
      },
      aiEnabled: this.options.aiEnabled ?? true,
      log: (event) => this.logs.push(event),
    };
  }
}
 
function request(body: unknown = { activityId: ACTIVITY_ID }, method = "POST"): Request {
  return new Request("http://localhost/notify-new-activity", {
    method,
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}
 
async function call(fakes: Fakes, req: Request = request()) {
  const response = await handleRequest(req, fakes.deps());
  return { status: response.status, body: await response.json() };
}
 
Deno.test("sends one AI text per family, in the language of its app, to every phone", async () => {
  const fakes = new Fakes();
 
  const { status, body } = await call(fakes);
 
  assertEquals(status, 200);
  assertEquals(body, { status: "SENT", sent: 3 });
  assertEquals(fakes.llmCalls.length, 1);
  assertEquals(fakes.llmCalls[0].timeoutMs, NOTIFICATION_LLM_TIMEOUT_MS);
  assertEquals(fakes.claims, [
    { accountIds: ["anna"], text: AI_TEXTS.ca, source: "ai" },
    { accountIds: ["bob"], text: AI_TEXTS.en, source: "ai" },
  ]);
  const url = `afterbell://activity/${ACTIVITY_ID}`;
  assertEquals(fakes.sent, [[
    { to: "ExponentPushToken[anna]", ...AI_TEXTS.ca, data: { url, activityId: ACTIVITY_ID } },
    { to: "ExponentPushToken[bob-1]", ...AI_TEXTS.en, data: { url, activityId: ACTIVITY_ID } },
    { to: "ExponentPushToken[bob-2]", ...AI_TEXTS.en, data: { url, activityId: ACTIVITY_ID } },
  ]]);
  assertEquals(fakes.logs[0].outcome, "sent");
  assertEquals(fakes.logs[0].source, "ai");
});
 
Deno.test("never sends family data to the LLM", async () => {
  const fakes = new Fakes();
 
  await call(fakes);
 
  const prompt = JSON.stringify(fakes.llmCalls[0].messages);
  assert(!prompt.includes("anna"));
  assert(!prompt.includes("ExponentPushToken"));
});
 
Deno.test("skips the families that already got a notification today", async () => {
  const fakes = new Fakes({ alreadyNotified: ["anna"] });
 
  const { body } = await call(fakes);
 
  assertEquals(body, { status: "SENT", sent: 2 });
  assertEquals(fakes.sent[0].map((message) => message.to), ["ExponentPushToken[bob-1]", "ExponentPushToken[bob-2]"]);
});
 
Deno.test("sends nothing when every family was already notified", async () => {
  const fakes = new Fakes({ alreadyNotified: ["anna", "bob"] });
 
  const { body } = await call(fakes);
 
  assertEquals(body, { status: "SENT", sent: 0 });
  assertEquals(fakes.sent, []);
});
 
Deno.test("uses the template when the AI is off", async () => {
  const fakes = new Fakes({ aiEnabled: false });
 
  await call(fakes);
 
  assertEquals(fakes.llmCalls, []);
  assertEquals(fakes.claims.map((claim) => claim.source), ["template", "template"]);
  assertEquals(fakes.claims[0].text.title, "Nova activitat per a tu");
  assertEquals(fakes.logs[0].llm_failure, "disabled");
});
 
Deno.test("uses the template when the LLM fails or answers badly", async () => {
  const cases: [() => Promise<LlmResult>, NotifyLogEvent["llm_failure"]][] = [
    [() => Promise.reject(new LlmError("timeout", "LLM timed out")), "timeout"],
    [() => Promise.reject(new LlmError("http", "LLM returned HTTP 500")), "llm_error"],
    [() => Promise.resolve({ content: "not json", promptTokens: 0, completionTokens: 0, latencyMs: 0 }), "invalid_output"],
  ];
  for (const [llm, failure] of cases) {
    const fakes = new Fakes({ llm });
 
    const { body } = await call(fakes);
 
    assertEquals(body, { status: "SENT", sent: 3 });
    assertEquals(fakes.claims.map((claim) => claim.source), ["template", "template"]);
    assertEquals(fakes.logs[0].llm_failure, failure);
  }
});
 
Deno.test("uses the template only for a language the LLM left out", async () => {
  const fakes = new Fakes({ llm: () => llmAnswer({ en: AI_TEXTS.en }) });
 
  await call(fakes);
 
  assertEquals(fakes.claims.map((claim) => claim.source), ["template", "ai"]);
});
 
Deno.test("removes the tokens of uninstalled apps", async () => {
  const fakes = new Fakes({ invalidTokens: ["ExponentPushToken[bob-2]"] });
 
  await call(fakes);
 
  assertEquals(fakes.removed, [["ExponentPushToken[bob-2]"]]);
});
 
Deno.test("answers 502 when Expo fails", async () => {
  const fakes = new Fakes({ sendError: new Error("Expo is down") });
 
  const { status } = await call(fakes);
 
  assertEquals(status, 502);
  assertEquals(fakes.logs[0].outcome, "send_failed");
});
 
Deno.test("does nothing without recipients", async () => {
  const fakes = new Fakes({ recipients: [] });
 
  const { body } = await call(fakes);
 
  assertEquals(body, { status: "NO_RECIPIENTS", sent: 0 });
  assertEquals(fakes.llmCalls, []);
  assertEquals(fakes.logs[0].outcome, "no_recipients");
});
 
Deno.test("only the provider of a published activity can notify", async () => {
  assertEquals((await call(new Fakes({ userId: null }))).status, 401);
  assertEquals((await call(new Fakes({ userId: "another-club" }))).status, 404);
  assertEquals((await call(new Fakes({ activity: null }))).status, 404);
  const draft = await call(new Fakes({ activity: { ...ACTIVITY, status: "draft" } }));
  assertEquals(draft.status, 409);
  assertEquals(draft.body.error.code, "not_published");
});
 
Deno.test("rejects a request without a valid activity id", async () => {
  assertEquals((await call(new Fakes(), request({ activityId: "1; DROP TABLE" }))).status, 400);
  assertEquals((await call(new Fakes(), request({}))).status, 400);
  const notJson = new Request("http://localhost/notify-new-activity", { method: "POST", body: "{" });
  assertEquals((await call(new Fakes(), notJson)).status, 400);
});
 
Deno.test("only accepts POST", async () => {
  const response = await handleRequest(request(undefined, "GET"), new Fakes().deps());
  assertEquals(response.status, 405);
  await response.body?.cancel();
  const options = await handleRequest(request(undefined, "OPTIONS"), new Fakes().deps());
  assertEquals(options.status, 200);
  await options.body?.cancel();
});
 
Deno.test("answers 500 on an unexpected error", async () => {
  const fakes = new Fakes();
  const deps = fakes.deps();
  deps.store.recipients = () => Promise.reject(new Error("database down"));
 
  const response = await handleRequest(request(), deps);
 
  assertEquals(response.status, 500);
  await response.body?.cancel();
  assertEquals(fakes.logs[0].outcome, "error");
});
 