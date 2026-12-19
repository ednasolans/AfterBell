import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import Stripe from "npm:stripe@23";
import {
  type Deps,
  handleRequest,
  type MarkResult,
  SignatureError,
  type WebhookEvent,
  WebhookNotConfiguredError,
} from "../stripe-webhook/handler.ts";
import { verifyEvent } from "../stripe-webhook/verify.ts";

const SECRET = "whsec_test_secret";

function event(type: string, amountReceived = 3000): WebhookEvent {
  return {
    id: "evt_1",
    type,
    created: 1_799_575_200, // 2027-01-10T10:00:00Z
    data: { object: { id: "pi_1", amount_received: amountReceived } },
  };
}

function request(body: unknown, signature: string | null = "t=1,v1=fake", method = "POST") {
  const headers = new Headers();
  if (signature) headers.set("Stripe-Signature", signature);
  return new Request("http://localhost/stripe-webhook", {
    method,
    headers,
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
}

// The signature is checked by verify.ts: here any signature is accepted,
// unless the test makes it fail
function setup(markResult: MarkResult = "marked") {
  const marked: { id: string; amountCents: number; paidAt: string }[] = [];
  const deleted: string[] = [];
  let verifyError: Error | null = null;
  let dbError: Error | null = null;

  const deps: Deps = {
    verifyEvent: async (body) => {
      if (verifyError) throw verifyError;
      return JSON.parse(body);
    },
    payments: {
      markSucceeded: async (id, amountCents, paidAt) => {
        if (dbError) throw dbError;
        marked.push({ id, amountCents, paidAt: paidAt.toISOString() });
        return markResult;
      },
      deletePending: async (id) => {
        if (dbError) throw dbError;
        deleted.push(id);
      },
    },
  };
  return {
    deps,
    marked,
    deleted,
    failVerify: (error: Error) => (verifyError = error),
    failDb: () => (dbError = new Error("database down")),
  };
}

// ----------------------------------------------------------------- handler

Deno.test("a succeeded payment marks the enrolment as paid", async () => {
  const s = setup();
  const res = await handleRequest(request(event("payment_intent.succeeded", 3500)), s.deps);
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("Cache-Control"), "no-store");
  assertEquals(res.headers.get("X-Content-Type-Options"), "nosniff");
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), null);
  assertEquals(await res.json(), { received: true });
  assertEquals(s.marked, [{ id: "pi_1", amountCents: 3500, paidAt: "2027-01-10T10:00:00.000Z" }]);
});

for (const result of ["already_paid", "unknown", "duplicate"] as const) {
  Deno.test(`a payment that is ${result} is answered with 200, so Stripe does not retry`, async () => {
    const s = setup(result);
    const res = await handleRequest(request(event("payment_intent.succeeded")), s.deps);
    assertEquals(res.status, 200);
  });
}

Deno.test("a cancelled PaymentIntent deletes its pending payment", async () => {
  const s = setup();
  const res = await handleRequest(request(event("payment_intent.canceled")), s.deps);
  assertEquals(res.status, 200);
  assertEquals(s.deleted, ["pi_1"]);
  assertEquals(s.marked, []);
});

Deno.test("other events are ignored", async () => {
  const s = setup();
  const res = await handleRequest(request(event("payment_intent.payment_failed")), s.deps);
  assertEquals(res.status, 200);
  assertEquals(s.marked, []);
  assertEquals(s.deleted, []);
});

Deno.test("a request without a signature is rejected", async () => {
  const s = setup();
  const res = await handleRequest(request(event("payment_intent.succeeded"), null), s.deps);
  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "missing_signature" });
  assertEquals(s.marked, []);
});

Deno.test("a request with a wrong signature is rejected", async () => {
  const s = setup();
  s.failVerify(new SignatureError("No signatures found"));
  const res = await handleRequest(request(event("payment_intent.succeeded")), s.deps);
  assertEquals(res.status, 400);
  assertEquals(await res.json(), { error: "invalid_signature" });
  assertEquals(s.marked, []);
});

Deno.test("only POST is accepted", async () => {
  const res = await handleRequest(request(null, "t=1,v1=fake", "GET"), setup().deps);
  assertEquals(res.status, 405);
});

Deno.test("without the webhook secret it answers 500", async () => {
  const s = setup();
  s.failVerify(new WebhookNotConfiguredError());
  const res = await handleRequest(request(event("payment_intent.succeeded")), s.deps);
  assertEquals(res.status, 500);
  assertEquals(await res.json(), { error: "webhook_not_configured" });
});

Deno.test("a database error answers 500, so Stripe sends the event again", async () => {
  const s = setup();
  s.failDb();
  const res = await handleRequest(request(event("payment_intent.succeeded")), s.deps);
  assertEquals(res.status, 500);
  assertEquals(await res.json(), { error: "internal_error" });
});

// ----------------------------------------------------------------- real signatures

const stripe = new Stripe("sk_unused");
const cryptoProvider = Stripe.createSubtleCryptoProvider();

function sign(body: string, secret = SECRET, timestamp = Math.floor(Date.now() / 1000)) {
  return stripe.webhooks.generateTestHeaderStringAsync({
    payload: body,
    secret,
    timestamp,
    cryptoProvider,
  });
}

Deno.test("an event signed with the secret is accepted", async () => {
  const body = JSON.stringify(event("payment_intent.succeeded"));
  const verified = await verifyEvent(body, await sign(body), SECRET);
  assertEquals(verified.data.object.id, "pi_1");
});

Deno.test("an event signed with another secret is rejected", async () => {
  const body = JSON.stringify(event("payment_intent.succeeded"));
  await assertRejects(
    async () => verifyEvent(body, await sign(body, "whsec_other"), SECRET),
    SignatureError,
  );
});

Deno.test("a body changed after signing is rejected", async () => {
  const body = JSON.stringify(event("payment_intent.succeeded"));
  const changed = JSON.stringify(event("payment_intent.succeeded", 1));
  await assertRejects(async () => verifyEvent(changed, await sign(body), SECRET), SignatureError);
});

Deno.test("an old signature is rejected (replay)", async () => {
  const body = JSON.stringify(event("payment_intent.succeeded"));
  const anHourAgo = Math.floor(Date.now() / 1000) - 3600;
  await assertRejects(
    async () => verifyEvent(body, await sign(body, SECRET, anHourAgo), SECRET),
    SignatureError,
  );
});

Deno.test("without the secret the event is not verified", async () => {
  const body = JSON.stringify(event("payment_intent.succeeded"));
  await assertRejects(
    async () => verifyEvent(body, await sign(body), undefined),
    WebhookNotConfiguredError,
  );
});
