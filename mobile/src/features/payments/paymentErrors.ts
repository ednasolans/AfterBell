import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// The codes returned by the create-payment-intent Edge Function, plus
// payment_failed when the PaymentSheet fails
const ERROR_MESSAGE_KEYS = new Map<string, TranslationKey>([
  ["already_paid", "thisEnrolmentIsAlreadyPaid"],
  ["not_accepted", "onlyAcceptedEnrolmentsCanBePaid"],
  ["not_available", "thisActivityIsNoLongerAvailable"],
  ["payment_in_progress", "aPaymentForThisEnrolmentIsBeing"],
  ["free_activity", "thisActivityIsFree"],
]);

// Codes after which the list is out of date and must be loaded again
const REFRESH_CODES = new Set(["already_paid", "payment_in_progress"]);

export class PaymentError extends Error {
  constructor(readonly code: string | undefined) {
    super(code ?? "payment_error");
    this.name = "PaymentError";
  }

  get refreshesList(): boolean {
    return this.code !== undefined && REFRESH_CODES.has(this.code);
  }
}

export function toPaymentErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  const key =
    error instanceof PaymentError && error.code
      ? ERROR_MESSAGE_KEYS.get(error.code)
      : undefined;
  return tr(key ?? "thePaymentCouldNotBeCompleted");
}
