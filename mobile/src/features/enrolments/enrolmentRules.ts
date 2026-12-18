import { tr, type TranslationKey } from "@/lib/i18n/i18n";
import { type Activity, isFinished } from "@/lib/activity";

import {
  type ActivityPlaces,
  type EnrolmentProfile,
  type EnrolmentRequest,
  type EnrolmentState,
  type EnrolmentStatus,
  type ReceivedEnrolmentRequest,
} from "./types";

// Same rules as send_enrolment_request. Unpublished activities never reach the
// customer, so only finished and full ones are left.
export type Availability = "available" | "finished" | "full";

export const UNAVAILABLE_MESSAGE_KEYS: Record<
  Exclude<Availability, "available">,
  TranslationKey
> = {
  finished: "thisActivityHasFinishedSoItDoes",
  full: "thisActivityIsFullYouCanAsk",
};

export function getAvailability(
  activity: Pick<Activity, "endDate" | "maxParticipants">,
  enrolledCount: number | null,
  today?: string,
): Availability {
  if (isFinished(activity, today)) {
    return "finished";
  }
  const { maxParticipants } = activity;
  if (
    maxParticipants !== null &&
    enrolledCount !== null &&
    enrolledCount >= maxParticipants
  ) {
    return "full";
  }
  return "available";
}

// A pending or accepted request holds the profile: it cannot ask again
export function isActiveStatus(status: EnrolmentStatus): boolean {
  return status === "pending" || status === "accepted";
}

export function activeRequestsFor(
  requests: EnrolmentRequest[],
  activityId: string,
): EnrolmentRequest[] {
  return requests.filter(
    (request) =>
      request.activityId === activityId && isActiveStatus(request.status),
  );
}

// The profiles that can still ask for this activity
export function profilesThatCanAsk(
  profiles: EnrolmentProfile[],
  requests: EnrolmentRequest[],
  activityId: string,
): EnrolmentProfile[] {
  const taken = new Set(
    activeRequestsFor(requests, activityId).map(
      (request) => request.familyProfileId,
    ),
  );
  return profiles.filter((profile) => !taken.has(profile.id));
}

// "Anna", "Anna and Pau", "Anna, Pau and Marc"
export function formatNameList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return tr("namesAndLast", {
    names: names.slice(0, -1).join(", "),
    last: names.at(-1),
  });
}

// What the family can do about paying a request:
//   paid     the Stripe webhook confirmed the payment
//   payable  accepted, with a price, and the activity is still available
//   free     accepted, and the activity is free
//   none     nothing to pay (not accepted, or no longer available)
export type PaymentState = "paid" | "payable" | "free" | "none";

export function getPaymentState(
  request: Pick<
    EnrolmentRequest,
    "status" | "paidAt" | "activityPrice" | "activityAvailable"
  >,
): PaymentState {
  if (request.paidAt) return "paid";
  if (request.status !== "accepted") return "none";
  if (request.activityPrice === 0) return "free";
  return request.activityAvailable ? "payable" : "none";
}

// An accepted request moves from the Enrolment requests tab to the Enrolments one
export function isEnrolment({
  status,
}: Pick<EnrolmentRequest, "status">): boolean {
  return status === "accepted";
}

// The colour of an enrolment in the Enrolments tab. An ended activity is
// expired even if it was never paid: there is nothing left to pay.
export function getEnrolmentState(
  request: Pick<
    EnrolmentRequest,
    "activityEndDate" | "paidAt" | "activityPrice"
  >,
  today?: string,
): EnrolmentState {
  if (isFinished({ endDate: request.activityEndDate }, today)) return "expired";
  if (request.paidAt || request.activityPrice === 0) return "active";
  return "pending_payment";
}

// "8 / 12" or "3 (no limit)"
export function formatPlaces({
  takenPlaces,
  maxParticipants,
}: Pick<ActivityPlaces, "takenPlaces" | "maxParticipants">): string {
  return maxParticipants === null
    ? tr("countNoLimit", { count: takenPlaces })
    : `${takenPlaces} / ${maxParticipants}`;
}

export function isFullActivity({
  availablePlaces,
}: Pick<ActivityPlaces, "availablePlaces">): boolean {
  return availablePlaces !== null && availablePlaces <= 0;
}

// "8 years old": the age calculated from the date of birth
export function formatProfileAge({
  familyProfileAge,
}: Pick<ReceivedEnrolmentRequest, "familyProfileAge">): string {
  return tr("countYearsOld", { count: familyProfileAge });
}
