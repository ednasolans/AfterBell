// Logic of the stripe-webhook Edge Function (#178). It receives its
// dependencies, so the tests run without Stripe or a database.
// Stripe retries an event until it gets a 2xx: an event that is handled,
// or that never needs handling, gets a 200; a failure of ours gets a 500.

import { SECURITY_RESPONSE_HEADERS } from "../_shared/http.ts";

// The part of a Stripe event that the webhook reads
export type WebhookEvent = {
  id: string;
  type: string;
  // Seconds since the epoch, when Stripe created the event
  created: number;
  data: { object: { id: string; amount_received?: number } };
};

export type MarkResult = "marked" | "already_paid" | "unknown" | "duplicate";

export type Deps = {
  // Throws a SignatureError when the body was not signed by Stripe
  verifyEvent: (body: string, signature: string) => Promise<WebhookEvent>;
  payments: {
    markSucceeded: (
      paymentIntentId: string,
      amountCents: number,
      paidAt: Date,
    ) => Promise<MarkResult>;
    deletePending: (paymentIntentId: string) => Promise<void>;
  };
};

// The signature is missing, wrong or too old
export class SignatureError extends Error {}

// STRIPE_WEBHOOK_SECRET is missing in the secrets of the function
export class WebhookNotConfiguredError extends Error {}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: SECURITY_RESPONSE_HEADERS });
}

async function handleEvent(event: WebhookEvent, deps: Deps): Promise<void> {
  const intent = event.data.object;
  switch (event.type) {
    case "payment_intent.succeeded": {
      const result = await deps.payments.markSucceeded(
        intent.id,
        intent.amount_received ?? 0,
        new Date(event.created * 1000),
      );
      if (result === "unknown") {
        console.warn(`stripe-webhook: no payment for ${intent.id}, ignored`);
      } else if (result === "duplicate") {
        console.error(`stripe-webhook: ${intent.id} paid an enrolment that was already paid`);
      }
      return;
    }
    case "payment_intent.canceled":
      // A new payment can be started for the enrolment
      await deps.payments.deletePending(intent.id);
      return;
    default:
      // Not subscribed to it: nothing to do
      return;
  }
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  const signature = req.headers.get("Stripe-Signature");
  if (!signature) return json(400, { error: "missing_signature" });

  try {
    // The exact bytes Stripe signed: the body must not be parsed before
    const event = await deps.verifyEvent(await req.text(), signature);
    await handleEvent(event, deps);
    return json(200, { received: true });
  } catch (error) {
    if (error instanceof SignatureError) return json(400, { error: "invalid_signature" });
    if (error instanceof WebhookNotConfiguredError) {
      console.error("stripe-webhook: STRIPE_WEBHOOK_SECRET is not set");
      return json(500, { error: "webhook_not_configured" });
    }
    console.error("stripe-webhook failed", error);
    return json(500, { error: "internal_error" });
  }
}
