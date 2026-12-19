import { assertEquals } from "jsr:@std/assert@1";
import {
  type Deps,
  handleRequest,
  type NewPaymentIntent,
  type PaymentDetails,
  type PaymentIntent,
  PrepareError,
  StripeError,
  StripeNotConfiguredError,
} from "../create-payment-intent/handler.ts";

const REQUEST_ID = "e7700000-0000-0000-0000-000000000001";

const DETAILS: PaymentDetails = {
  amountCents: 3000,
  pricePeriod: "per_month",
  activityId: "d7700000-0000-0000-0000-000000000001",
  activityTitle: "Football",
  pending: null,
};

type Payment = { requestId: string; amountCents: number; pricePeriod: string };

// A fake Stripe and a fake payments table, both in memory
function setup(details: PaymentDetails | Error = DETAILS) {
  const intents = new Map<string, PaymentIntent>();
  const payments = new Map<string, Payment>();
  const created: NewPaymentIntent[] = [];
  const cancelled: string[] = [];
  let prepared = details;
  let authenticated = true;
  // Simulates another call that saves its payment first
  let raceWith: string | null = null;

  const deps: Deps = {
    isAuthenticated: async () => authenticated,
    prepare: async () => {
      if (prepared instanceof Error) throw prepared;
      return prepared;
    },
    stripe: {
      create: async (intent) => {
        created.push(intent);
        const id = `pi_${created.length}`;
        const stored = {
          id,
          clientSecret: `${id}_secret`,
          status: "requires_payment_method",
          amountCents: intent.amountCents,
        };
        intents.set(id, stored);
        return stored;
      },
      retrieve: async (id) => intents.get(id)!,
      updateAmount: async (id, amountCents) => {
        const updated = { ...intents.get(id)!, amountCents };
        intents.set(id, updated);
        return updated;
      },
      cancel: async (id) => {
        cancelled.push(id);
        intents.set(id, { ...intents.get(id)!, status: "canceled" });
      },
    },
    payments: {
      savePending: async ({ paymentIntentId, ...payment }) => {
        if (raceWith) {
          prepared = {
            ...DETAILS,
            pending: { paymentIntentId: raceWith, amountCents: DETAILS.amountCents },
          };
          return false;
        }
        payments.set(paymentIntentId, payment);
        return true;
      },
      updateAmount: async (paymentIntentId, amountCents) => {
        payments.set(paymentIntentId, { ...payments.get(paymentIntentId)!, amountCents });
      },
      deletePending: async (paymentIntentId) => {
        payments.delete(paymentIntentId);
      },
    },
  };

  return {
    deps,
    intents,
    payments,
    created,
    cancelled,
    logout: () => {
      authenticated = false;
    },
    // A PaymentIntent that already exists in Stripe and in the table
    startPayment: (id: string, status: string, amountCents = DETAILS.amountCents) => {
      intents.set(id, { id, clientSecret: `${id}_secret`, status, amountCents });
      payments.set(id, { requestId: REQUEST_ID, amountCents, pricePeriod: "per_month" });
      prepared = { ...DETAILS, pending: { paymentIntentId: id, amountCents } };
    },
    raceWith: (id: string) => {
      intents.set(id, {
        id,
        clientSecret: `${id}_secret`,
        status: "requires_payment_method",
        amountCents: DETAILS.amountCents,
      });
      raceWith = id;
    },
    request: (body: unknown = { enrolmentRequestId: REQUEST_ID }, method = "POST") =>
      handleRequest(
        new Request("http://localhost", {
          method,
          body: method === "POST" ? JSON.stringify(body) : undefined,
        }),
        deps,
      ),
  };
}

Deno.test("creates a PaymentIntent with the amount of the database and saves it as pending", async () => {
  const app = setup();
  const response = await app.request();

  assertEquals(response.status, 200);
  assertEquals(response.headers.get("Cache-Control"), "no-store");
  assertEquals(response.headers.get("X-Content-Type-Options"), "nosniff");
  assertEquals(await response.json(), {
    clientSecret: "pi_1_secret",
    amountCents: 3000,
    currency: "eur",
    pricePeriod: "per_month",
  });
  assertEquals(app.created, [{
    amountCents: 3000,
    description: "AfterBell: Football",
    metadata: { enrolment_request_id: REQUEST_ID, activity_id: DETAILS.activityId },
  }]);
  assertEquals(app.payments.get("pi_1"), {
    requestId: REQUEST_ID,
    amountCents: 3000,
    pricePeriod: "per_month",
  });
});

Deno.test("the app cannot choose the amount", async () => {
  const app = setup();
  const response = await app.request({ enrolmentRequestId: REQUEST_ID, amountCents: 1 });

  assertEquals((await response.json()).amountCents, 3000);
  assertEquals(app.created[0].amountCents, 3000);
});

Deno.test("a second tap reuses the PaymentIntent in progress", async () => {
  const app = setup();
  app.startPayment("pi_open", "requires_payment_method");
  const response = await app.request();

  assertEquals(response.status, 200);
  assertEquals((await response.json()).clientSecret, "pi_open_secret");
  assertEquals(app.created, []);
});

Deno.test("a PaymentIntent that needs 3D Secure is reused", async () => {
  const app = setup();
  app.startPayment("pi_3ds", "requires_action");
  const response = await app.request();

  assertEquals((await response.json()).clientSecret, "pi_3ds_secret");
});

Deno.test("a new price updates the PaymentIntent in progress", async () => {
  const app = setup();
  app.startPayment("pi_old", "requires_payment_method", 2500);
  const response = await app.request();

  assertEquals((await response.json()).amountCents, 3000);
  assertEquals(app.intents.get("pi_old")?.amountCents, 3000);
  assertEquals(app.payments.get("pi_old")?.amountCents, 3000);
  assertEquals(app.created, []);
});

Deno.test("a PaymentIntent cancelled in Stripe is replaced by a new one", async () => {
  const app = setup();
  app.startPayment("pi_cancelled", "canceled");
  const response = await app.request();

  assertEquals(response.status, 200);
  assertEquals((await response.json()).clientSecret, "pi_1_secret");
  assertEquals(app.payments.has("pi_cancelled"), false);
  assertEquals(app.payments.has("pi_1"), true);
});

for (const status of ["processing", "succeeded"]) {
  Deno.test(`a payment that is ${status} waits for the webhook`, async () => {
    const app = setup();
    app.startPayment("pi_paid", status);
    const response = await app.request();

    assertEquals(response.status, 409);
    assertEquals(await response.json(), { error: "payment_in_progress" });
    assertEquals(app.created, []);
  });
}

Deno.test("two calls at once keep one PaymentIntent and cancel the other", async () => {
  const app = setup();
  app.raceWith("pi_first");
  const response = await app.request();

  assertEquals(response.status, 200);
  assertEquals((await response.json()).clientSecret, "pi_first_secret");
  assertEquals(app.cancelled, ["pi_1"]);
});

const PREPARE_ERRORS: [string, number, string][] = [
  ["Request not found", 404, "not_found"],
  ["Not the requesting customer", 403, "forbidden"],
  ["Only accepted enrolments can be paid", 409, "not_accepted"],
  ["This enrolment is already paid", 409, "already_paid"],
  ["This activity is not available", 409, "not_available"],
  ["This activity is free", 422, "free_activity"],
];

for (const [message, status, error] of PREPARE_ERRORS) {
  Deno.test(`"${message}" is answered with ${status} ${error}`, async () => {
    const app = setup(new PrepareError(message));
    const response = await app.request();

    assertEquals(response.status, status);
    assertEquals(await response.json(), { error });
    assertEquals(app.created, []);
  });
}

Deno.test("an unknown database error is a 500", async () => {
  const app = setup(new PrepareError("connection lost"));
  const response = await app.request();

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { error: "internal_error" });
});

Deno.test("a Stripe failure is a 502 and nothing is saved", async () => {
  const app = setup();
  app.deps.stripe.create = () => Promise.reject(new StripeError("api down"));
  const response = await app.request();

  assertEquals(response.status, 502);
  assertEquals(await response.json(), { error: "stripe_error" });
  assertEquals(app.payments.size, 0);
});

Deno.test("without the Stripe key the function says so", async () => {
  const app = setup();
  app.deps.stripe.create = () => Promise.reject(new StripeNotConfiguredError());
  const response = await app.request();

  assertEquals(response.status, 500);
  assertEquals(await response.json(), { error: "stripe_not_configured" });
});

Deno.test("only logged-in users can pay", async () => {
  const app = setup();
  app.logout();
  const response = await app.request();

  assertEquals(response.status, 401);
  assertEquals(app.created, []);
});

for (const body of [{}, { enrolmentRequestId: "abc" }, { enrolmentRequestId: 7 }, null]) {
  Deno.test(`rejects the body ${JSON.stringify(body)}`, async () => {
    const response = await setup().request(body);
    assertEquals(response.status, 400);
    assertEquals(await response.json(), { error: "invalid_request" });
  });
}

Deno.test("only POST is accepted, and the CORS preflight is answered", async () => {
  const app = setup();
  assertEquals((await app.request(undefined, "GET")).status, 405);
  const preflight = await app.request(undefined, "OPTIONS");
  assertEquals(preflight.status, 200);
  assertEquals(preflight.headers.get("Access-Control-Allow-Methods"), "POST, OPTIONS");
});
