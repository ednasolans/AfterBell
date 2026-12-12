// Entry point of the stripe-webhook Edge Function (#178).
// Stripe calls it without a Supabase session (verify_jwt = false in
// config.toml): the Stripe signature is what proves the event is real.
// Local run:
//   npx supabase functions serve stripe-webhook --env-file supabase/functions/.env
//   stripe listen --events payment_intent.succeeded,payment_intent.canceled \
//     --forward-to localhost:54321/functions/v1/stripe-webhook
// Secrets: STRIPE_WEBHOOK_SECRET (whsec_…), different locally and remotely.

import { createClient } from "npm:@supabase/supabase-js@2";
import { handleRequest, type MarkResult } from "./handler.ts";
import { verifyEvent } from "./verify.ts";

Deno.serve((req) => {
  // Service role client: only it can mark a payment as succeeded
  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  return handleRequest(req, {
    verifyEvent: (body, signature) =>
      verifyEvent(body, signature, Deno.env.get("STRIPE_WEBHOOK_SECRET")),
    payments: {
      markSucceeded: async (paymentIntentId, amountCents, paidAt) => {
        const { data, error } = await admin.rpc("mark_payment_succeeded", {
          p_payment_intent_id: paymentIntentId,
          p_amount_cents: amountCents,
          p_paid_at: paidAt.toISOString(),
        });
        if (error) throw error;
        return data as MarkResult;
      },
      deletePending: async (paymentIntentId) => {
        const { error } = await admin.from("payments").delete()
          .match({ stripe_payment_intent_id: paymentIntentId, status: "pending" });
        if (error) throw error;
      },
    },
  });
});
