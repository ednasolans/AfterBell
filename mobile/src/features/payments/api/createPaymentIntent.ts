import { supabase } from "@/lib/supabase";

import { PaymentError } from "../paymentErrors";

// What the app needs to open the PaymentSheet. The amount comes from the
// database, never from the app.
export interface PaymentIntentDetails {
  clientSecret: string;
  amountCents: number;
  currency: string;
  pricePeriod: string;
}

// The function answers { error: "code" }; Supabase keeps the response in
// error.context
async function readErrorCode(error: unknown): Promise<string | undefined> {
  const context = (error as { context?: { json?: () => Promise<unknown> } })
    .context;
  if (typeof context?.json !== "function") {
    return undefined;
  }
  try {
    const body = (await context.json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : undefined;
  } catch {
    return undefined;
  }
}

// Starts the payment of an accepted enrolment, or reuses the one in progress
export async function createPaymentIntent(
  enrolmentRequestId: string,
): Promise<PaymentIntentDetails> {
  const { data, error } = await supabase.functions.invoke<PaymentIntentDetails>(
    "create-payment-intent",
    { body: { enrolmentRequestId } },
  );
  if (error || !data?.clientSecret) {
    throw new PaymentError(error ? await readErrorCode(error) : undefined);
  }
  return data;
}
