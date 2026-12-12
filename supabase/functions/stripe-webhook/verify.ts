// Checks that an event was signed by Stripe with the secret of the webhook.
// Separate from index.ts so the tests can sign events with a known secret.

import Stripe from "npm:stripe@23";
import { SignatureError, type WebhookEvent, WebhookNotConfiguredError } from "./handler.ts";

// Only the webhook helpers are used: no request goes to the Stripe API
const stripe = new Stripe("sk_unused", { httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();

export async function verifyEvent(
  body: string,
  signature: string,
  secret: string | undefined,
): Promise<WebhookEvent> {
  if (!secret) throw new WebhookNotConfiguredError();
  try {
    const event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      secret,
      undefined,
      cryptoProvider,
    );
    return event as unknown as WebhookEvent;
  } catch (error) {
    throw new SignatureError(error instanceof Error ? error.message : String(error));
  }
}
