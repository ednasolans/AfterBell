// Entry point of the create-payment-intent Edge Function (#177).
// Local run: npx supabase functions serve create-payment-intent --env-file supabase/functions/.env
// Secrets: STRIPE_SECRET_KEY (sk_test_…), only here and never in the app.

import { createClient } from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@23";
import {
  CURRENCY,
  handleRequest,
  type PaymentIntent,
  PrepareError,
  StripeError,
  StripeNotConfiguredError,
} from "./handler.ts";

// The PostgreSQL code of a unique violation
const UNIQUE_VIOLATION = "23505";

type PreparedRow = {
  amount_cents: number;
  price_period: string;
  activity_id: string;
  activity_title: string;
  pending_payment_intent_id: string | null;
  pending_amount_cents: number | null;
};

function stripeClient(): Stripe {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new StripeNotConfiguredError();
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}

function toPaymentIntent(intent: Stripe.PaymentIntent): PaymentIntent {
  return {
    id: intent.id,
    clientSecret: intent.client_secret ?? "",
    status: intent.status,
    amountCents: intent.amount,
  };
}

// Every Stripe error becomes a StripeError, so the app gets a 502
async function callStripe<T>(call: (stripe: Stripe) => Promise<T>): Promise<T> {
  const stripe = stripeClient();
  try {
    return await call(stripe);
  } catch (error) {
    throw new StripeError(error instanceof Error ? error.message : String(error));
  }
}

Deno.serve((req) => {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  // Client acting as the caller: prepare_enrolment_payment checks auth.uid()
  const caller = createClient(
    url,
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } },
  );
  // Service role client, only to write the payments
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
    auth: { persistSession: false },
  });

  return handleRequest(req, {
    isAuthenticated: async () => {
      if (!token) return false;
      const { data, error } = await caller.auth.getUser(token);
      return !error && Boolean(data.user);
    },
    prepare: async (requestId) => {
      const { data, error } = await caller
        .rpc("prepare_enrolment_payment", { p_request_id: requestId })
        .single<PreparedRow>();
      if (error) throw new PrepareError(error.message);
      return {
        amountCents: data.amount_cents,
        pricePeriod: data.price_period,
        activityId: data.activity_id,
        activityTitle: data.activity_title,
        pending: data.pending_payment_intent_id
          ? {
            paymentIntentId: data.pending_payment_intent_id,
            amountCents: data.pending_amount_cents ?? 0,
          }
          : null,
      };
    },
    stripe: {
      create: ({ amountCents, description, metadata }) =>
        callStripe(async (stripe) =>
          toPaymentIntent(
            await stripe.paymentIntents.create({
              amount: amountCents,
              currency: CURRENCY,
              description,
              metadata,
              automatic_payment_methods: { enabled: true },
            }),
          )
        ),
      retrieve: (id) =>
        callStripe(async (stripe) => toPaymentIntent(await stripe.paymentIntents.retrieve(id))),
      updateAmount: (id, amountCents) =>
        callStripe(async (stripe) =>
          toPaymentIntent(await stripe.paymentIntents.update(id, { amount: amountCents }))
        ),
      cancel: (id) =>
        callStripe(async (stripe) => {
          await stripe.paymentIntents.cancel(id);
        }),
    },
    payments: {
      savePending: async ({ requestId, amountCents, pricePeriod, paymentIntentId }) => {
        const { error } = await admin.from("payments").insert({
          enrolment_request_id: requestId,
          amount_cents: amountCents,
          price_period: pricePeriod,
          stripe_payment_intent_id: paymentIntentId,
        });
        if (error?.code === UNIQUE_VIOLATION) return false;
        if (error) throw error;
        return true;
      },
      updateAmount: async (paymentIntentId, amountCents) => {
        const { error } = await admin.from("payments").update({ amount_cents: amountCents })
          .match({ stripe_payment_intent_id: paymentIntentId, status: "pending" });
        if (error) throw error;
      },
      deletePending: async (paymentIntentId) => {
        const { error } = await admin.from("payments").delete()
          .match({ stripe_payment_intent_id: paymentIntentId, status: "pending" });
        if (error) throw error;
      },
    },
  });
});
