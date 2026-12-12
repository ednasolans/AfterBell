import {
  initPaymentSheet,
  PaymentSheetError,
  presentPaymentSheet,
} from "@stripe/stripe-react-native";
import * as Linking from "expo-linking";

import { PaymentError } from "./paymentErrors";

// The Stripe PaymentSheet works on Android and iOS (also in Expo Go)
export const PAYMENTS_SUPPORTED = true;

export const STRIPE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "";

// "paid": Stripe accepted the payment; the webhook marks the enrolment as paid.
// "cancelled": the family closed the sheet without paying.
export type PaymentSheetResult = "paid" | "cancelled";

// The family only sees a general message; in development the reason of
// Stripe is shown in the Metro console (it never has card data)
function logStripeError(
  step: string,
  error: { code: string; message: string },
) {
  if (__DEV__) {
    console.warn(`Stripe ${step} failed: ${error.code} ${error.message}`);
  }
}

export async function openPaymentSheet(
  clientSecret: string,
): Promise<PaymentSheetResult> {
  if (!STRIPE_PUBLISHABLE_KEY) {
    throw new PaymentError("stripe_not_configured");
  }
  const init = await initPaymentSheet({
    merchantDisplayName: "AfterBell",
    paymentIntentClientSecret: clientSecret,
    // Where the bank sends the family back after a 3-D Secure check
    returnURL: Linking.createURL("stripe-redirect"),
  });
  if (init.error) {
    logStripeError("initPaymentSheet", init.error);
    throw new PaymentError("payment_failed");
  }

  // A declined card is shown inside the sheet, which lets the family retry
  const { error } = await presentPaymentSheet();
  if (!error) return "paid";
  if (error.code === PaymentSheetError.Canceled) return "cancelled";
  logStripeError("presentPaymentSheet", error);
  throw new PaymentError("payment_failed");
}
