import { tr, type TranslationKey } from "@/lib/i18n/i18n";

// Messages returned by the enrolment database functions.
const KNOWN_ERROR_KEYS = new Map<string, TranslationKey>([
  [
    "This activity is not available for enrolment",
    "thisActivityIsNotAvailableForEnrolment",
  ],
  [
    "This family profile already has a request for this activity",
    "thisFamilyProfileAlreadyHasARequest",
  ],
  ["This activity is full", "thisActivityIsFull"],
  ["Family profile is not accessible", "familyProfileIsNotAccessible"],
  [
    "Only pending or accepted requests can be cancelled",
    "onlyPendingOrAcceptedRequestsCanBe",
  ],
  ["There are no places left in this activity", "thereAreNoPlacesLeftInThis"],
  ["Only pending requests can be accepted", "onlyPendingRequestsCanBeAccepted"],
  ["Only pending requests can be rejected", "onlyPendingRequestsCanBeRejected"],
  ["A paid enrolment cannot be cancelled", "aPaidEnrolmentCannotBeCancelled"],
]);

export function toEnrolmentErrorMessage(
  error: Error | null,
  genericMessage: string,
): string | null {
  if (!error) return null;

  const key = KNOWN_ERROR_KEYS.get(error.message);
  return key ? tr(key) : genericMessage;
}
