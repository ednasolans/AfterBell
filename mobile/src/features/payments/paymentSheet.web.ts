// The Stripe PaymentSheet does not exist on the web: families pay from the
// mobile app (team decision, #179)
import { PaymentError } from "./paymentErrors";

export const PAYMENTS_SUPPORTED = false;

export const STRIPE_PUBLISHABLE_KEY = "";

export type PaymentSheetResult = "paid" | "cancelled";

export function openPaymentSheet(): Promise<PaymentSheetResult> {
  return Promise.reject(new PaymentError("not_supported"));
}
