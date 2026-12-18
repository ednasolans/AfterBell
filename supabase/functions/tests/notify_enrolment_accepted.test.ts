import { assertEquals } from "jsr:@std/assert@1";
import {
  type AcceptedRecipient,
  acceptedText,
  type Deps,
  ENROLMENTS_URL,
  handleRequest,
  type NotifyAcceptedLogEvent,
  type PushMessage,
  TITLE_MAX_LENGTH,
} from "../notify-enrolment-accepted/handler.ts";

const REQUEST_ID = "e2600000-0000-0000-0000-000000000001";

const RECIPIENTS: AcceptedRecipient[] = [
  { token: "ExponentPushToken[anna-1]", language: "ca", activityTitle: "Football" },
  { token: "ExponentPushToken[anna-2]", language: "ca", activityTitle: "Football" },
];

/** Fake session, database and Expo: they record what they receive. */
class Fakes {
  claims: { requestId: string; providerId: string }[] = [];
  sent: PushMessage[][] = [];
  removed: string[][] = [];
  logs: NotifyAcceptedLogEvent[] = [];

  constructor(
    public options: {
      userId?: string | null;
      recipients?: AcceptedRecipient[];
      invalidTokens?: string[];
      sendError?: Error;
      claimError?: Error;
    } = {},
  ) {}

  deps(): Deps {
    return {
      getUserId: () => Promise.resolve(this.options.userId === undefined ? "club" : this.options.userId),
      claim: (requestId, providerId) => {
        this.claims.push({ requestId, providerId });
        if (this.options.claimError) return Promise.reject(this.options.claimError);
        return Promise.resolve(this.options.recipients ?? RECIPIENTS);
      },
      send: (messages) => {
        this.sent.push(messages);
        if (this.options.sendError) return Promise.reject(this.options.sendError);
        return Promise.resolve(this.options.invalidTokens ?? []);
      },
      removeTokens: (tokens) => {
        this.removed.push(tokens);
        return Promise.resolve();
      },
      log: (event) => this.logs.push(event),
    };
  }
}

function post(body: unknown): Request {
  return new Request("http://localhost/notify-enrolment-accepted", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

Deno.test("sends the push to every device of the family, in its language", async () => {
  const fakes = new Fakes();

  const response = await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { status: "SENT", sent: 2 });
  assertEquals(fakes.claims, [{ requestId: REQUEST_ID, providerId: "club" }]);
  assertEquals(fakes.sent[0][0], {
    to: "ExponentPushToken[anna-1]",
    title: "Sol·licitud acceptada",
    body: "La teva sol·licitud per a Football s'ha acceptat.",
    data: { url: ENROLMENTS_URL, type: "enrolment_accepted", requestId: REQUEST_ID },
  });
  assertEquals(fakes.sent[0].map((message) => message.to), [
    "ExponentPushToken[anna-1]",
    "ExponentPushToken[anna-2]",
  ]);
  assertEquals(fakes.logs, [{ outcome: "sent", sent: 2 }]);
});

Deno.test("sends nothing when the push was already claimed", async () => {
  const fakes = new Fakes({ recipients: [] });

  const response = await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(response.status, 200);
  assertEquals(await response.json(), { status: "NOTHING_TO_SEND", sent: 0 });
  assertEquals(fakes.sent, []);
  assertEquals(fakes.logs, [{ outcome: "nothing_to_send", sent: 0 }]);
});

Deno.test("removes the tokens of uninstalled apps", async () => {
  const fakes = new Fakes({ invalidTokens: ["ExponentPushToken[anna-2]"] });

  await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(fakes.removed, [["ExponentPushToken[anna-2]"]]);
});

Deno.test("answers 502 when Expo fails", async () => {
  const fakes = new Fakes({ sendError: new Error("Expo push returned HTTP 500") });

  const response = await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(response.status, 502);
  assertEquals((await response.json()).error.code, "send_failed");
  assertEquals(fakes.logs, [{ outcome: "send_failed", sent: 0 }]);
});

Deno.test("needs a session", async () => {
  const fakes = new Fakes({ userId: null });

  const response = await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(response.status, 401);
  assertEquals(fakes.claims, []);
});

for (const [name, body] of [
  ["not JSON", "{"],
  ["without requestId", {}],
  ["with a requestId that is not a UUID", { requestId: "1; DROP TABLE" }],
] as const) {
  Deno.test(`rejects a body ${name}`, async () => {
    const fakes = new Fakes();

    const response = await handleRequest(post(body), fakes.deps());

    assertEquals(response.status, 400);
    assertEquals(fakes.claims, []);
  });
}

Deno.test("only accepts POST", async () => {
  const response = await handleRequest(new Request("http://localhost/", { method: "GET" }), new Fakes().deps());
  assertEquals(response.status, 405);
  assertEquals(response.headers.get("Cache-Control"), "no-store");
  assertEquals(response.headers.get("X-Content-Type-Options"), "nosniff");

  const preflight = await handleRequest(new Request("http://localhost/", { method: "OPTIONS" }), new Fakes().deps());
  assertEquals(preflight.status, 200);
  assertEquals(preflight.headers.get("X-Content-Type-Options"), "nosniff");
  await preflight.body?.cancel();
});

Deno.test("answers 500 without details when the database fails", async () => {
  const fakes = new Fakes({ claimError: new Error("connection refused") });

  const response = await handleRequest(post({ requestId: REQUEST_ID }), fakes.deps());

  assertEquals(response.status, 500);
  assertEquals((await response.json()).error.message, "Unexpected error");
  assertEquals(fakes.logs, [{ outcome: "error", sent: 0 }]);
});

Deno.test("writes the text in the language of the app, English when unknown", () => {
  assertEquals(acceptedText("es", "Ajedrez").body, "Tu solicitud para Ajedrez se ha aceptado.");
  assertEquals(acceptedText("en", "Chess"), { title: "Request accepted", body: "Your request for Chess was accepted." });
  assertEquals(acceptedText(null, "Chess").title, "Request accepted");
  assertEquals(acceptedText("fr", "Chess").title, "Request accepted");
});

Deno.test("cuts long activity titles", () => {
  const exact = "a".repeat(TITLE_MAX_LENGTH);
  assertEquals(acceptedText("en", exact).body, `Your request for ${exact} was accepted.`);

  const long = "b".repeat(TITLE_MAX_LENGTH + 1);
  const body = acceptedText("en", long).body;
  assertEquals(body, `Your request for ${"b".repeat(TITLE_MAX_LENGTH - 1)}… was accepted.`);
});
