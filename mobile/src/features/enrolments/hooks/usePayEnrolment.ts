import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { createPaymentIntent } from "@/features/payments/api/createPaymentIntent";
import { PaymentError } from "@/features/payments/paymentErrors";
import { openPaymentSheet } from "@/features/payments/paymentSheet";

import { type EnrolmentRequest } from "../types";
import { enrolmentKeys } from "./enrolmentKeys";

// Stripe accepts the payment at once, but the enrolment is paid when the
// webhook arrives: the list is loaded again until it shows the payment
export const CONFIRMATION_INTERVAL_MS = 2000;
export const CONFIRMATION_TIMEOUT_MS = 20000;

async function payEnrolment(requestId: string) {
  const { clientSecret } = await createPaymentIntent(requestId);
  return openPaymentSheet(clientSecret);
}

// confirming: paid in Stripe, waiting for the webhook.
// slow: the webhook did not arrive in time; it will appear later.
export type ConfirmationState = "confirming" | "slow";

export function usePayEnrolment(requests: EnrolmentRequest[] | undefined) {
  const queryClient = useQueryClient();
  const [paidId, setPaidId] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);

  const pay = useMutation({
    mutationFn: payEnrolment,
    onSuccess: (result, requestId) => {
      if (result === "paid") {
        setSlow(false);
        setPaidId(requestId);
      }
    },
    onError: (error) => {
      if (error instanceof PaymentError && error.refreshesList) {
        void queryClient.invalidateQueries({ queryKey: enrolmentKeys.mine() });
      }
    },
  });

  const confirmed = Boolean(
    paidId && requests?.find((request) => request.id === paidId)?.paidAt,
  );

  useEffect(() => {
    if (!paidId || confirmed) return;
    const interval = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: enrolmentKeys.mine() });
    }, CONFIRMATION_INTERVAL_MS);
    const timeout = setTimeout(() => {
      clearInterval(interval);
      setSlow(true);
    }, CONFIRMATION_TIMEOUT_MS);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [paidId, confirmed, queryClient]);

  function confirmationOf(requestId: string): ConfirmationState | null {
    if (requestId !== paidId || confirmed) return null;
    return slow ? "slow" : "confirming";
  }

  return { pay, confirmationOf };
}
