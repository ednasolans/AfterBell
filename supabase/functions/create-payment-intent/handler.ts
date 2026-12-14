// Logic of the create-payment-intent Edge Function (#177). It receives its
// dependencies, so the tests run without Stripe or a database.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const CURRENCY = "eur";

// What prepare_enrolment_payment returns for an enrolment that can be paid
export type PaymentDetails = {
  amountCents: number;
  pricePeriod: string;
  activityId: string;
  activityTitle: string;
  pending: { paymentIntentId: string; amountCents: number } | null;
};

export type PaymentIntent = {
  id: string;
  clientSecret: string;
  status: string;
  amountCents: number;
};

export type NewPaymentIntent = {
  amountCents: number;
  description: string;
  metadata: Record<string, string>;
};

export type Deps = {
  isAuthenticated: () => Promise<boolean>;
  // Throws a PrepareError with the message of the database when it cannot be paid
  prepare: (requestId: string) => Promise<PaymentDetails>;
  stripe: {
    create: (intent: NewPaymentIntent) => Promise<PaymentIntent>;
    retrieve: (id: string) => Promise<PaymentIntent>;
    updateAmount: (id: string, amountCents: number) => Promise<PaymentIntent>;
    cancel: (id: string) => Promise<void>;
  };
  payments: {
    // false when the enrolment already has a pending payment (two calls at once)
    savePending: (payment: {
      requestId: string;
      amountCents: number;
      pricePeriod: string;
      paymentIntentId: string;
    }) => Promise<boolean>;
    updateAmount: (paymentIntentId: string, amountCents: number) => Promise<void>;
    deletePending: (paymentIntentId: string) => Promise<void>;
  };
};

// An error of prepare_enrolment_payment, with its message
export class PrepareError extends Error {}

// An error of the Stripe API
export class StripeError extends Error {}

// STRIPE_SECRET_KEY is missing in the secrets of the function
export class StripeNotConfiguredError extends Error {}

// The PaymentSheet can still complete a PaymentIntent in these statuses
const PAYABLE_STATUSES = new Set([
  "requires_payment_method",
  "requires_confirmation",
  "requires_action",
]);

const PREPARE_ERRORS: Record<string, { status: number; error: string }> = {
  "Request not found": { status: 404, error: "not_found" },
  "Not the requesting customer": { status: 403, error: "forbidden" },
  "Only accepted enrolments can be paid": { status: 409, error: "not_accepted" },
  "This enrolment is already paid": { status: 409, error: "already_paid" },
  "This activity is not available": { status: 409, error: "not_available" },
  "This activity is free": { status: 422, error: "free_activity" },
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

function success(intent: PaymentIntent, details: PaymentDetails): Response {
  return json(200, {
    clientSecret: intent.clientSecret,
    amountCents: intent.amountCents,
    currency: CURRENCY,
    pricePeriod: details.pricePeriod,
  });
}

// The pending PaymentIntent, with the current price. Null when Stripe
// cancelled it: its row is deleted, so a new one can be created.
async function reusePending(
  deps: Deps,
  details: PaymentDetails,
  pending: NonNullable<PaymentDetails["pending"]>,
): Promise<PaymentIntent | null> {
  const intent = await deps.stripe.retrieve(pending.paymentIntentId);
  if (intent.status === "canceled") {
    await deps.payments.deletePending(intent.id);
    return null;
  }
  // Paid in Stripe, waiting for the webhook to mark it as paid
  if (!PAYABLE_STATUSES.has(intent.status)) throw new HttpError(409, "payment_in_progress");
  if (intent.amountCents === details.amountCents) return intent;

  // The provider changed the price after the payment was started
  const updated = await deps.stripe.updateAmount(intent.id, details.amountCents);
  await deps.payments.updateAmount(intent.id, details.amountCents);
  return updated;
}

async function createPending(
  deps: Deps,
  requestId: string,
  details: PaymentDetails,
): Promise<PaymentIntent> {
  const intent = await deps.stripe.create({
    amountCents: details.amountCents,
    description: `AfterBell: ${details.activityTitle}`,
    // Only ids: nothing about the children, who are minors
    metadata: { enrolment_request_id: requestId, activity_id: details.activityId },
  });
  const saved = await deps.payments.savePending({
    requestId,
    amountCents: details.amountCents,
    pricePeriod: details.pricePeriod,
    paymentIntentId: intent.id,
  });
  if (saved) return intent;

  // Another call started a payment at the same time: keep that one
  await deps.stripe.cancel(intent.id);
  const current = await deps.prepare(requestId);
  if (!current.pending) throw new HttpError(409, "payment_in_progress");
  const existing = await reusePending(deps, current, current.pending);
  if (!existing) throw new HttpError(409, "payment_in_progress");
  return existing;
}

export async function handleRequest(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  try {
    if (!(await deps.isAuthenticated())) return json(401, { error: "unauthorized" });

    const input = await req.json().catch(() => null);
    const requestId: unknown = input?.enrolmentRequestId;
    if (typeof requestId !== "string" || !UUID.test(requestId)) {
      return json(400, { error: "invalid_request" });
    }

    const details = await deps.prepare(requestId);
    const reused = details.pending ? await reusePending(deps, details, details.pending) : null;
    const intent = reused ?? (await createPending(deps, requestId, details));
    return success(intent, details);
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { error: error.code });
    if (error instanceof PrepareError) {
      const known = PREPARE_ERRORS[error.message];
      if (known) return json(known.status, { error: known.error });
    }
    if (error instanceof StripeNotConfiguredError) {
      console.error("create-payment-intent: STRIPE_SECRET_KEY is not set");
      return json(500, { error: "stripe_not_configured" });
    }
    if (error instanceof StripeError) {
      console.error("create-payment-intent: Stripe failed", error.message);
      return json(502, { error: "stripe_error" });
    }
    console.error("create-payment-intent failed", error);
    return json(500, { error: "internal_error" });
  }
}
